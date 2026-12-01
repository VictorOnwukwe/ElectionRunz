import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LocalizationService } from '../core/i18n/LocalizationService';
import { TRANSLATIONS } from '../core/i18n/translations';
import { TEST_FIXED_REQUESTS as ASSISTANCE_REQUESTS } from '../election/assistance/assistanceTestFixtures';
import { VoterAssistance } from '../election/assistance/VoterAssistance';
import { asHTMLElement, installMockDocument, MockElement } from '../testing/mockDom';
import { AssistancePanel } from './AssistancePanel';

const A = ASSISTANCE_REQUESTS[0]!;
const B = ASSISTANCE_REQUESTS[1]!;

let uninstall: () => void;
let win: MockElement;
beforeEach(() => {
  uninstall = installMockDocument();
  win = new MockElement('window');
  (globalThis as unknown as { window: unknown }).window = win;
});
afterEach(() => {
  uninstall();
  delete (globalThis as unknown as { window?: unknown }).window;
});

function rig(language: 'en' | 'pcm' = 'en') {
  const parent = new MockElement('div');
  const i18n = new LocalizationService(language);
  const assistance = new VoterAssistance({ fixed: ASSISTANCE_REQUESTS });
  const panel = new AssistancePanel({ parent: asHTMLElement(parent), i18n, assistance });
  const card = () => parent.find('assist-card')!;
  const click = (cls: string) => parent.find(cls)!.dispatchEvent({ type: 'click' });
  const key = (k: string) => win.dispatchEvent({ type: 'keydown', key: k, preventDefault: () => undefined });
  return { parent, i18n, assistance, panel, card, click, key };
}

describe('AssistancePanel', () => {
  it('is hidden until someone is spoken to', () => {
    const { card, panel } = rig();
    panel.update();
    expect(card().style.display).toBe('none');
  });

  it('shows who is asking, what they ask, one help button and "Not now"', () => {
    const { card, assistance, panel, parent } = rig();
    assistance.open(A.id);
    panel.update();
    expect(card().style.display).toBe('flex');
    expect(parent.find('assist-speaker')!.textContent).toBe(TRANSLATIONS.en[A.speakerKey]);
    expect(parent.find('assist-body')!.textContent).toBe(TRANSLATIONS.en[A.askKey]);
    expect(parent.find('assist-help')!.textContent).toBe(TRANSLATIONS.en[A.helpKey]);
    expect(parent.find('assist-skip')!.textContent).toBe('Not now');
    expect(parent.find('assist-help')!.type).toBe('button');
  });

  it('skip closes the card without helping', () => {
    const { card, assistance, panel, click } = rig();
    assistance.open(A.id);
    panel.update();
    click('assist-skip');
    panel.update();
    expect(card().style.display).toBe('none');
    expect(assistance.helpedCount).toBe(0);
    expect(assistance.statusOf(A.id)).toBe('available');
  });

  it('helping swaps to the thank-you with no buttons, then the card goes away', () => {
    const { card, assistance, panel, click, parent } = rig();
    assistance.open(A.id);
    panel.update();
    click('assist-help');
    panel.update();
    expect(assistance.helpedCount).toBe(1);
    expect(card().getAttribute('data-mode')).toBe('result');
    expect(parent.find('assist-body')!.textContent).toBe(TRANSLATIONS.en[A.resultKey]);
    expect(parent.find('assist-actions')!.style.display).toBe('none');
    assistance.update(6, A.x, A.z);
    panel.update();
    expect(card().style.display).toBe('none');
  });

  it('shows the countdown shrinking, and closes with the conversation on timeout', () => {
    const { card, assistance, panel, parent } = rig();
    assistance.open(A.id);
    panel.update();
    expect(parent.find('assist-timer-fill')!.style.width).toBe('100%');
    assistance.update(10, A.x, A.z);
    panel.update();
    expect(parent.find('assist-timer-fill')!.style.width).toBe('50%');
    assistance.update(10.1, A.x, A.z);
    panel.update();
    expect(card().style.display).toBe('none');
  });

  it('Enter helps and Escape skips, and neither does anything when nobody is asking', () => {
    const { assistance, panel, key } = rig();
    key('Enter');
    key('Escape');
    expect(assistance.helpedCount).toBe(0);
    assistance.open(A.id);
    panel.update();
    key('Escape');
    expect(assistance.isActive).toBe(false);
    assistance.open(B.id);
    key('Enter');
    expect(assistance.helpedCount).toBe(1);
  });

  it('follows the language: English, Nigerian Pidgin, and a switch in the middle of a conversation', () => {
    const { assistance, panel, i18n, parent } = rig('pcm');
    assistance.open(A.id);
    panel.update();
    expect(parent.find('assist-body')!.textContent).toBe(TRANSLATIONS.pcm[A.askKey]);
    expect(parent.find('assist-skip')!.textContent).toBe(TRANSLATIONS.pcm['assist.notNow']);
    i18n.setLanguage('en');
    expect(parent.find('assist-body')!.textContent).toBe(TRANSLATIONS.en[A.askKey]);
    expect(parent.find('assist-help')!.textContent).toBe(TRANSLATIONS.en[A.helpKey]);
    i18n.setLanguage('pcm');
    assistance.help();
    panel.update();
    expect(parent.find('assist-body')!.textContent).toBe(TRANSLATIONS.pcm[A.resultKey]);
  });

  it('a reset hides the card', () => {
    const { card, assistance, panel } = rig();
    assistance.open(A.id);
    panel.update();
    assistance.reset();
    panel.update();
    expect(card().style.display).toBe('none');
  });

  it('dispose removes the card and stops listening to the keyboard', () => {
    const { parent, assistance, panel, key } = rig();
    assistance.open(A.id);
    panel.dispose();
    expect(parent.find('assist-card')).toBeNull();
    key('Enter');
    expect(assistance.helpedCount).toBe(0);
    expect(win.listenerCount()).toBe(0);
  });
});
