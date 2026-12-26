import Dexie, { type EntityTable } from 'dexie';
import { parseSave, type SaveEnvelope } from './schema';

export const AUTOSAVE_ID = 'automatico';

export class LondonDatabase extends Dexie {
  declare campaigns: EntityTable<SaveEnvelope, 'campaignId'>;

  constructor(name = 'londres-1859') {
    super(name);
    // Nunca edite uma versão publicada: acrescente version(2).stores(...).upgrade(...).
    this.version(1).stores({ campaigns: 'campaignId, savedAt' });
  }

  async saveCampaign(save: SaveEnvelope): Promise<void> {
    await this.campaigns.put(parseSave(save));
  }

  async loadCampaign(campaignId: string): Promise<SaveEnvelope | null> {
    const row = await this.campaigns.get(campaignId);
    return row ? parseSave(row) : null;
  }

  async listCampaigns(): Promise<Pick<SaveEnvelope, 'campaignId' | 'name' | 'savedAt'>[]> {
    const rows = await this.campaigns.orderBy('savedAt').reverse().toArray();
    return rows.map(({ campaignId, name, savedAt }) => ({ campaignId, name, savedAt }));
  }
}

export const db = new LondonDatabase();
