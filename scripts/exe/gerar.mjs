// Gera programa/Londres-1859.exe com o jogo inteiro dentro. Uso: npm run exe (Windows, Node 25.5+).
// Usa o próprio Node: https://nodejs.org/api/single-executable-applications.html
import { execFileSync, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  openSync,
  closeSync,
  readFileSync,
  readSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
  writeSync,
} from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const OUT = path.resolve('programa');
const WORK = path.join(OUT, 'temporario');
const EXE = path.join(OUT, 'Londres-1859.exe');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(WORK, { recursive: true });

const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => path.join(f.parentPath, f.name));
const assets = {};
for (const file of files) {
  const key = path.relative('dist', file).replaceAll('\\', '/');
  if (!key.startsWith('sounds/') && !key.startsWith('.vite/')) assets[key] = path.resolve(file);
}

// A página avisa ao programa que está aberta; é assim que ele sabe quando encerrar.
const page = readFileSync('dist/index.html', 'utf8');
assets['index.html'] = path.join(WORK, 'index.html');
writeFileSync(
  assets['index.html'],
  page.replace('</head>', "<script>new EventSource('/vivo')</script></head>"),
);

// Licenças do que vai dentro: bibliotecas, fontes e o próprio Node.
const licenses = [readFileSync('dist/.vite/license.md', 'utf8')];
for (const font of ['im-fell-english', 'unifrakturcook'])
  licenses.push(
    `# @fontsource/${font}\n\n${readFileSync(`node_modules/@fontsource/${font}/LICENSE`, 'utf8')}`,
  );
const nodeLicense = path.join(path.dirname(process.execPath), 'LICENSE');
if (!existsSync(nodeLicense)) throw new Error(`Falta a licença do Node: ${nodeLicense}`);
licenses.push(`# Node.js ${process.version}\n\n${readFileSync(nodeLicense, 'utf8')}`);
assets['licencas.txt'] = path.join(OUT, 'LICENCAS.txt');
writeFileSync(assets['licencas.txt'], licenses.join('\n\n---\n\n'));

// Ícone: a torre do relógio, da folha do criador.
const art = readFileSync('public/icons/relogio.webp').toString('base64');
const browser = await chromium.launch({ channel: 'msedge' });
const tab = await browser.newPage();
const sizes = [256, 48, 32, 16];
const images = await tab.evaluate(
  async ({ art, sizes }) => {
    const image = new Image();
    image.src = `data:image/webp;base64,${art}`;
    await image.decode();
    return sizes.map((size) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const c = canvas.getContext('2d');
      c.fillStyle = '#e8d9b0';
      c.beginPath();
      c.roundRect(0, 0, size, size, size * 0.16);
      c.fill();
      c.imageSmoothingQuality = 'high';
      const k = (size * 0.86) / Math.max(image.width, image.height);
      const [w, h] = [image.width * k, image.height * k];
      c.drawImage(image, (size - w) / 2, (size - h) / 2, w, h);
      return canvas.toDataURL('image/png').split(',')[1];
    });
  },
  { art, sizes },
);
await browser.close();
images.forEach((data, i) =>
  writeFileSync(path.join(WORK, `icone-${i}.png`), Buffer.from(data, 'base64')),
);

const base = path.join(WORK, 'base.exe');
copyFileSync(process.execPath, base);
// Troca o ícone do Node pelo do jogo, com a função do próprio Windows para isso.
const code = `
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class Res {
  public delegate bool Each(IntPtr m, IntPtr type, IntPtr name, IntPtr p);
  public delegate bool EachLang(IntPtr m, IntPtr type, IntPtr name, ushort lang, IntPtr p);
  [DllImport("kernel32", CharSet=CharSet.Unicode, SetLastError=true)] public static extern IntPtr LoadLibraryEx(string f, IntPtr h, uint flags);
  [DllImport("kernel32")] public static extern bool FreeLibrary(IntPtr m);
  [DllImport("kernel32", CharSet=CharSet.Unicode)] public static extern bool EnumResourceNames(IntPtr m, IntPtr type, Each f, IntPtr p);
  [DllImport("kernel32", CharSet=CharSet.Unicode)] public static extern bool EnumResourceLanguages(IntPtr m, IntPtr type, IntPtr name, EachLang f, IntPtr p);
  [DllImport("kernel32", CharSet=CharSet.Unicode, SetLastError=true)] public static extern IntPtr BeginUpdateResource(string f, bool wipe);
  [DllImport("kernel32", SetLastError=true)] public static extern bool UpdateResource(IntPtr h, IntPtr type, IntPtr name, ushort lang, byte[] data, uint size);
  [DllImport("kernel32", SetLastError=true)] public static extern bool EndUpdateResource(IntPtr h, bool discard);
  public static List<long[]> Groups(string file) {
    var found = new List<long[]>();
    IntPtr m = LoadLibraryEx(file, IntPtr.Zero, 2);
    if (m == IntPtr.Zero) throw new Exception("abrir");
    EnumResourceNames(m, (IntPtr)14, (a, t, n, p) => {
      if (((long)n >> 16) == 0) EnumResourceLanguages(m, t, n, (b, u, v, lang, q) => { found.Add(new long[]{ (long)n, lang }); return true; }, IntPtr.Zero);
      return true;
    }, IntPtr.Zero);
    FreeLibrary(m);
    return found;
  }
}
'@
$groups = [Res]::Groups($env:ALVO)
if ($groups.Count -eq 0) { throw 'sem icone' }
$sizes = ${JSON.stringify(sizes).replace('[', '@(').replace(']', ')')}
$h = [Res]::BeginUpdateResource($env:ALVO, $false)
if ($h -eq [IntPtr]::Zero) { throw 'atualizar' }
foreach ($g in $groups) {
  $dir = New-Object System.IO.MemoryStream
  $w = New-Object System.IO.BinaryWriter $dir
  $w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$sizes.Count)
  for ($i = 0; $i -lt $sizes.Count; $i++) {
    $png = [System.IO.File]::ReadAllBytes("$env:PASTA\\icone-$i.png")
    $id = 900 + $i
    if (-not [Res]::UpdateResource($h, [IntPtr]3, [IntPtr]$id, [uint16]$g[1], $png, $png.Length)) { throw 'imagem' }
    $side = [byte]($sizes[$i] % 256)
    $w.Write($side); $w.Write($side); $w.Write([byte]0); $w.Write([byte]0)
    $w.Write([uint16]1); $w.Write([uint16]32); $w.Write([uint32]$png.Length); $w.Write([uint16]$id)
  }
  $data = $dir.ToArray()
  if (-not [Res]::UpdateResource($h, [IntPtr]14, [IntPtr]$g[0], [uint16]$g[1], $data, $data.Length)) { throw 'grupo' }
}
if (-not [Res]::EndUpdateResource($h, $false)) { throw 'gravar' }
`;
const swap = spawnSync(
  'powershell.exe',
  [
    '-NoProfile',
    '-NonInteractive',
    '-EncodedCommand',
    Buffer.from(code, 'utf16le').toString('base64'),
  ],
  { env: { ...process.env, ALVO: base, PASTA: WORK }, encoding: 'utf8' },
);
if (swap.status) throw new Error(`Ícone: ${swap.stderr}`);

const config = path.join(WORK, 'sea.json');
writeFileSync(
  config,
  JSON.stringify({
    // Caminho relativo: ele fica gravado no executável.
    main: 'scripts/exe/programa.mjs',
    mainFormat: 'module',
    executable: base,
    output: EXE,
    disableExperimentalSEAWarning: true,
    execArgvExtension: 'none',
    assets,
  }),
);
execFileSync(process.execPath, ['--build-sea', config], { stdio: 'inherit' });

// Marca como programa de janela, para não abrir o terminal preto (campo Subsystem do cabeçalho PE).
const fd = openSync(EXE, 'r+');
const word = Buffer.alloc(4);
readSync(fd, word, 0, 4, 0x3c);
const at = word.readUInt32LE(0) + 0x5c;
readSync(fd, word, 0, 2, at);
if (word.readUInt16LE(0) !== 3) throw new Error('Cabeçalho inesperado no executável.');
writeSync(fd, Buffer.from([2, 0]), 0, 2, at);
closeSync(fd);

rmSync(WORK, { recursive: true, force: true });
console.log(
  `${EXE}: ${(statSync(EXE).size / 1e6).toFixed(0)} MB, ${Object.keys(assets).length} arquivos`,
);
