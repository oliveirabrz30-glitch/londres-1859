import { afterEach, describe, expect, it } from 'vitest';
import { LondonDatabase } from '../../src/database/db';
import { parseSave, type SaveEnvelope } from '../../src/database/schema';
import { createWorld, tickWorld } from '../../src/engines/world';

const db = new LondonDatabase('teste');
afterEach(() => db.campaigns.clear());

const world = createWorld(5);
for (let i = 0; i < 1500; i++) tickWorld(world);
const save: SaveEnvelope = {
  schemaVersion: 1,
  campaignId: 'c1',
  name: 'Campanha',
  savedAt: '2026-01-01T00:00:00.000Z',
  world,
};

describe('salvamento', () => {
  it('guarda e devolve o mundo inteiro sem perdas', async () => {
    await db.saveCampaign(save);
    expect(await db.loadCampaign('c1')).toEqual(save);
    expect(await db.loadCampaign('outra')).toBeNull();
    expect((await db.listCampaigns()).map((c) => c.name)).toEqual(['Campanha']);
  });
  it('recusa versão desconhecida, arquivo truncado e personagem adulterado', async () => {
    await expect(db.saveCampaign({ ...save, schemaVersion: 99 } as never)).rejects.toThrow();
    expect(await db.campaigns.count()).toBe(0);
    expect(() => parseSave({})).toThrow();
    const broken = structuredClone(save) as unknown as {
      world: { entities: Record<string, { x: unknown }> };
    };
    Object.values(broken.world.entities)[0]!.x = 'aqui';
    expect(() => parseSave(broken)).toThrow();
  });
});
