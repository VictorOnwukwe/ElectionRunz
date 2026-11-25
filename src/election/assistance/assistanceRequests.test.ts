import { afterAll, describe, expect, it } from 'vitest';
import { TRANSLATIONS, type TranslationKey } from '../../core/i18n/translations';
import { CollisionWorld } from '../../world/collision';
import { PollingUnitBlockout } from '../../world/PollingUnitBlockout';
import { getQueueApproachPoint, getQueueSlotPoses, getRoutePoint } from '../../world/markers';
import { LOITER_SPOTS, SOCIAL_ANCHORS } from '../../npc/PollingPopulationDirector';
import { ASSISTANCE_REQUESTS, getAssistanceRequest } from './assistanceRequests';

const blockout = new PollingUnitBlockout();
const world = new CollisionWorld(blockout.colliders);
afterAll(() => blockout.dispose());

function distToSegment(p: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len2 = dx * dx + dz * dz;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz));
}

const textKeys = (r: (typeof ASSISTANCE_REQUESTS)[number]): TranslationKey[] => [r.speakerKey, r.askKey, r.helpKey, r.resultKey];

describe('assistance requests', () => {
  it('have unique ids and can be looked up', () => {
    const ids = ASSISTANCE_REQUESTS.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of ASSISTANCE_REQUESTS) expect(getAssistanceRequest(r.id)).toBe(r);
    expect(getAssistanceRequest('nobody')).toBeUndefined();
  });

  it('cover the three required situations', () => {
    expect(ASSISTANCE_REQUESTS.map((r) => r.id).sort()).toEqual(
      ['elderly_voter_waiting', 'first_time_voter_steps', 'lost_voter_queue'].sort(),
    );
  });

  it('stand in open ground inside the compound: not in a wall, and not on the queue, routes or social spots', () => {
    const slots = getQueueSlotPoses();
    const approach = getQueueApproachPoint();
    const route = [getRoutePoint('route_gate_entry'), getRoutePoint('route_polling_area_entry'), approach];
    for (const r of ASSISTANCE_REQUESTS) {
      expect(world.isBlocked(r.x, r.z, 0.6), `${r.id} clear of colliders`).toBe(false);
      for (const s of slots) expect(Math.hypot(r.x - s.x, r.z - s.z), `${r.id} vs slot`).toBeGreaterThan(1.8);
      expect(Math.hypot(r.x - approach.x, r.z - approach.z), `${r.id} vs approach`).toBeGreaterThan(2);
      for (let i = 0; i < route.length - 1; i++) {
        expect(distToSegment(r, route[i]!, route[i + 1]!), `${r.id} vs entrance route`).toBeGreaterThan(1.6);
      }
      for (const p of [...LOITER_SPOTS, ...SOCIAL_ANCHORS]) {
        expect(Math.hypot(r.x - p.x, r.z - p.z), `${r.id} vs loiter/social`).toBeGreaterThan(1.5);
      }
    }
    for (let i = 0; i < ASSISTANCE_REQUESTS.length; i++) {
      for (let j = i + 1; j < ASSISTANCE_REQUESTS.length; j++) {
        const a = ASSISTANCE_REQUESTS[i]!;
        const b = ASSISTANCE_REQUESTS[j]!;
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(4); // so only one is in range at a time
      }
    }
  });

  it('is localized in English and Nigerian Pidgin, with Pidgin written separately from English', () => {
    const keys = [...ASSISTANCE_REQUESTS.flatMap(textKeys), 'assist.notNow', 'assist.talk'] as TranslationKey[];
    for (const key of keys) {
      const en = TRANSLATIONS.en[key];
      const pcm = TRANSLATIONS.pcm[key];
      expect(en.length, `${key} en`).toBeGreaterThan(0);
      expect(pcm.length, `${key} pcm`).toBeGreaterThan(0);
      expect(pcm, `${key} differs`).not.toBe(en);
    }
  });

  it('is short enough to read in a few seconds, and has no branching choices in the copy', () => {
    for (const r of ASSISTANCE_REQUESTS) {
      for (const lang of ['en', 'pcm'] as const) {
        expect(TRANSLATIONS[lang][r.askKey].length).toBeLessThan(120);
        expect(TRANSLATIONS[lang][r.resultKey].length).toBeLessThan(220);
        expect(TRANSLATIONS[lang][r.helpKey].length).toBeLessThan(45);
      }
    }
  });

  it('keeps to neutral, general help: no parties, candidates, legal advice, or speaking as an official', () => {
    const banned = /\b(INEC|police|law|legal|court|party|parties|candidate|APC|PDP|LP|NNPP|persuade|campaign)\b/i;
    const impersonation = /\b(I am (an |the )?(official|officer|presiding|returning|agent)|as an official|on behalf of (INEC|the commission))/i;
    for (const r of ASSISTANCE_REQUESTS) {
      for (const lang of ['en', 'pcm'] as const) {
        for (const key of textKeys(r)) {
          const text = TRANSLATIONS[lang][key];
          expect(text, `${lang} ${key}`).not.toMatch(banned);
          expect(text, `${lang} ${key}`).not.toMatch(impersonation);
        }
      }
    }
  });

  it('tells the first-time voter only the steps that Act 1 really has, in order', () => {
    const text = TRANSLATIONS.en[getAssistanceRequest('first_time_voter_steps')!.resultKey].toLowerCase();
    const order = ['wait', 'verified', 'ballot', 'private', 'box'].map((w) => text.indexOf(w));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});
