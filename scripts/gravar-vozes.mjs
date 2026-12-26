// Grava, com as vozes do próprio Windows, as falas que viram o burburinho da cidade.
// As gravações ficam só neste computador (public/sounds/ não vai para o repositório).
// Uso: npm run vozes
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const LINES = {
  Daniel:
    'Pois eu lhe digo que o trem chegou atrasado outra vez. E quem foi que viu? O cocheiro viu tudo, da esquina. Duas moedas pelo peixe, nem uma a mais. Meu irmao trabalha na fabrica desde menino. A neblina desceu cedo hoje. Escute, isso nao se conta em voz alta. O navio partiu antes do amanhecer. Traga mais uma caneca, por favor. Nunca vi coisa igual em toda a minha vida. Dizem que o relogio bateu treze vezes. Boa noite, senhor, cuidado com os becos.',
  Maria:
    'Bom dia, minha senhora, como vai a familia? Flores frescas, colhidas hoje de manha. Eu ouvi passos no telhado a noite inteira. Nao me diga uma coisa dessas! O teatro estava cheio, todos de mascara. Ela saiu de casa e ninguem mais soube dela. O preco do pao subiu de novo. Venha, vamos sair daqui antes que escureca. Que chuva, meu Deus, que chuva. A costureira mora do outro lado da ponte. Pergunte ao padre, ele sabe de tudo.',
};
const folder = resolve('public/sounds');
const missing = Object.keys(LINES).filter(
  (name) => !existsSync(`${folder}/voz-${name.toLowerCase()}.wav`),
);
if (process.platform !== 'win32') {
  console.log('Vozes do Windows indisponíveis aqui: o jogo usa um murmúrio sintetizado.');
} else if (missing.length) {
  mkdirSync(folder, { recursive: true });
  const code = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
$all = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices
${missing
  .map(
    (name) => `
$voice = $all | Where-Object { $_.DisplayName -match '${name}' } | Select-Object -First 1
if ($voice) {
  $s = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
  $s.Voice = $voice
  $task = $asTask.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream]).Invoke($null, @($s.SynthesizeTextToStreamAsync('${LINES[name]}')))
  $task.Wait()
  $in = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($task.Result)
  $out = [System.IO.File]::Create((Join-Path $env:PASTA_VOZES 'voz-${name.toLowerCase()}.wav'))
  $in.CopyTo($out); $out.Close()
}`,
  )
  .join('\n')}`;
  spawnSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-EncodedCommand',
      Buffer.from(code, 'utf16le').toString('base64'),
    ],
    { stdio: 'ignore', env: { ...process.env, PASTA_VOZES: folder } },
  );
  const lost = missing.filter((name) => !existsSync(`${folder}/voz-${name.toLowerCase()}.wav`));
  console.log(
    lost.length
      ? `Sem a voz de ${lost.join(' e ')} neste Windows: o jogo usa um murmúrio sintetizado.`
      : 'Vozes gravadas.',
  );
}
