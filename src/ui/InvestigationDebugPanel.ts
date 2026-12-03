import type { CoverIntegrity } from '../investigation/CoverIntegrity';
import type { InvestigationRuntime } from '../investigation/InvestigationRuntime';
import type { ScenarioSession } from '../investigation/ScenarioSession';
import { normaliseRunSeed, plannedPresence } from '../investigation/ScenarioGenerator';
import { VARIANT_TEMPLATE_IDS, type VariantTemplateId } from '../investigation/scenarioPools';
import type { NpcRoster } from '../npc/NpcRoster';

export interface InvestigationDebugPanelOptions {
  readonly parent: HTMLElement;
  readonly session: ScenarioSession;
  readonly runtime: InvestigationRuntime;
  readonly roster: () => NpcRoster;
  /** Fictional seconds after the clock started at polls close (for schedule display). */
  readonly endSeconds: number;
  /** Starts a fresh run (back to setup) with this seed and optional variant. */
  readonly restartWith: (seed: string, variant: VariantTemplateId | undefined) => void;
  /** Makes the nearest cast person disclose what they hold (dev shortcut until authored investigative dialogue). */
  readonly tellNearest: () => string;
  /** Hidden cover (Prompt 43), shown here only. */
  readonly cover?: CoverIntegrity;
  readonly revisionDisclosure?: () => 'immediate' | 'on_contradiction';
  /** Opens the dev investigative fixture conversation with the nearest person. */
  readonly investigateNearest?: () => string;
  /** Reports held claims to an official (dev stand-in for the in-world report). */
  readonly reportFindings?: () => string;
}

/**
 * DEVELOPMENT ONLY (constructed only when `import.meta.env.DEV` and debug are on). Shows the hidden scenario: seed,
 * variant, who fills which slot, their schedules and live availability, clues, objectives and evidence. Offers a seed
 * and variant fixture selector, seed export and a disclosure shortcut. Nothing here is reachable from player UI.
 */
export class InvestigationDebugPanel {
  private readonly rootEl: HTMLDivElement;
  private readonly bodyEl: HTMLDivElement;
  private readonly statusEl: HTMLDivElement;
  private readonly seedInput: HTMLInputElement;
  private readonly variantSelect: HTMLSelectElement;
  private open = false;
  private shown = '';
  private note = '';
  private noteUntil = 0;

  constructor(private readonly options: InvestigationDebugPanelOptions) {
    const root = document.createElement('div');
    root.className = 'investigation-debug interactive';
    const toggle = this.button('scenario ▸', () => {
      this.open = !this.open;
      toggle.textContent = this.open ? 'scenario ▾' : 'scenario ▸';
      this.bodyEl.hidden = !this.open;
      this.shown = '';
      this.render();
    });
    root.appendChild(toggle);

    this.bodyEl = document.createElement('div');
    this.bodyEl.hidden = true;
    const controls = document.createElement('div');
    this.seedInput = document.createElement('input');
    this.seedInput.type = 'text';
    this.seedInput.placeholder = 'seed';
    this.seedInput.size = 12;
    this.seedInput.setAttribute('aria-label', 'Run seed');
    this.variantSelect = document.createElement('select');
    this.variantSelect.setAttribute('aria-label', 'Scenario variant');
    for (const v of ['auto', ...VARIANT_TEMPLATE_IDS]) {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = v;
      this.variantSelect.appendChild(o);
    }
    controls.append(this.seedInput, this.variantSelect);
    controls.appendChild(
      this.button('Restart with seed', () => {
        const seed = normaliseRunSeed(this.seedInput.value || options.session.seed || '');
        if (!seed) {
          this.flash('Seed must be 1-32 chars of a-z, 0-9, -');
          return;
        }
        const v = this.variantSelect.value;
        options.restartWith(seed, v === 'auto' ? undefined : (v as VariantTemplateId));
      }),
    );
    controls.appendChild(
      this.button('Copy seed', () => {
        const seed = options.session.seed ?? '';
        console.info(`[scenario] seed ${seed} variant ${options.session.generated?.templateId ?? '-'}`);
        void navigator.clipboard?.writeText(seed).catch(() => undefined);
        this.flash(`Copied seed ${seed} (also in console)`);
      }),
    );
    controls.appendChild(this.button('Tell nearest', () => this.flash(options.tellNearest())));
    if (options.investigateNearest) controls.appendChild(this.button('Investigate nearest', () => this.flash(options.investigateNearest!())));
    if (options.reportFindings) controls.appendChild(this.button('Report findings', () => this.flash(options.reportFindings!())));
    this.bodyEl.appendChild(controls);
    this.statusEl = document.createElement('div');
    this.bodyEl.appendChild(this.statusEl);
    root.appendChild(this.bodyEl);
    options.parent.appendChild(root);
    this.rootEl = root;
  }

  render(): void {
    if (!this.open) return;
    const text = this.describe();
    if (text === this.shown) return;
    this.shown = text;
    this.statusEl.textContent = text;
  }

  dispose(): void {
    this.rootEl.remove();
  }

  private describe(): string {
    const note = performance.now() < this.noteUntil ? `${this.note}\n` : '';
    return note + this.describeScenario();
  }

  private describeScenario(): string {
    const { session, runtime, endSeconds } = this.options;
    const g = session.generated;
    if (!g) return `seed ${session.seed ?? '-'}: NO SCENARIO\n${session.lastIssues.map((i) => `  ${i.code}: ${i.message}`).join('\n')}`;
    const roster = this.options.roster();
    const lines = [
      `seed ${g.seed} · ${g.templateId} (${g.threat}) · attempt ${g.attempt} · ${session.isActive ? 'ACTIVE' : 'waiting for Act 2'}`,
      'cast (slot body role schedule availability knowledge):',
      ...g.cast.map((b) => {
        const windows = plannedPresence(b.schedule, endSeconds)
          .map((w) => `${Math.round(w.from / 60)}-${Math.round(w.until / 60)}m${w.needsReturn ? '*' : ''}`)
          .join(',');
        return `  ${b.slot.padEnd(10)} ${b.bodyId.padEnd(7)} ${b.roleId.padEnd(14)} ${b.schedule}[${windows || 'own plan'}] ${roster.availability(b.npcId)} ${b.knowledgeIds.join(',') || '-'}`;
      }),
      `clues: ${(g.content.clues ?? []).map((c) => `${c.objectiveId.replace('obj_', '')}→${c.sourceRoleId}:${c.textKey.split('.').slice(-2).join('.')}`).join(' | ')}`,
    ];
    if (g.revision) lines.push(`revision: ${g.revision.variantId} (latest start ${hhmm(g.revision.latestAtMinutes)})`);
    else lines.push('revision: none (benign variant)');
    if (session.isActive) {
      const sc = runtime.scenarioState;
      lines.push(`scenario: ${sc?.variantId ?? '-'} rev ${sc?.revision ?? 0}${sc?.lastRevisionAtSeconds != null ? ` @${Math.round(sc.lastRevisionAtSeconds / 60)}m` : ''}`);
      const cover = this.options.cover;
      if (cover) {
        lines.push(`cover: ${cover.state} ${cover.exposure.toFixed(0)}/100${cover.exposedAtSeconds !== null ? ` exposed@${Math.round(cover.exposedAtSeconds / 60)}m` : ''}`);
        for (const e of cover.log.slice(-4)) lines.push(`  ${Math.round(e.atSeconds / 60)}m ${e.text}`);
      }
      const disclosure = this.options.revisionDisclosure?.() ?? 'immediate';
      const visible = runtime.revisionVisible(disclosure);
      const j = runtime.journal({ showOutdated: visible });
      lines.push(`player sees (${disclosure}, revision ${visible ? 'visible' : 'not visible'}): ${j.objectives.map((o) => `${o.objectiveId.replace('obj_', '')}=${o.status}`).join(' ') || '-'} · clues ${j.clues.length}`);
      const statuses = runtime.missions.statuses();
      lines.push(`objectives: ${Object.entries(statuses).map(([id, s]) => `${id.replace('obj_', '')}=${s}`).join(' ')}`);
      const records = runtime.evidence.records();
      lines.push(`evidence: ${records.length === 0 ? '-' : records.map((r) => `${r.knowledgeId}:${r.status}`).join(' ')}`);
    }
    return lines.join('\n');
  }

  private flash(message: string): void {
    this.note = message;
    this.noteUntil = performance.now() + 5000;
    this.render();
  }

  private button(label: string, fn: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.addEventListener('click', fn);
    return b;
  }
}

function hhmm(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
