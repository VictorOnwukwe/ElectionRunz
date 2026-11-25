import type { ActiveChatter, ChatterSystem } from '../npc/ChatterSystem';

export interface ChatterBubbleViewOptions {
  parent: HTMLElement;
  chatter: ChatterSystem;
}

/**
 * Renders lightweight, elegant speech bubbles for ambient NPC chatter in Act 1.
 * Positioned in the HUD with subtle styling so it never competes with tutorial prompts,
 * interaction buttons, or accreditation panels.
 */
export class ChatterBubbleView {
  private readonly root: HTMLDivElement;
  private readonly speakerLabel: HTMLSpanElement;
  private readonly speechText: HTMLParagraphElement;
  private readonly unsubscribe: (() => void)[] = [];

  constructor(options: ChatterBubbleViewOptions) {
    this.root = document.createElement('div');
    this.root.className = 'npc-chatter-bubble';
    this.root.setAttribute('role', 'status');
    this.root.setAttribute('aria-live', 'polite');
    this.root.style.display = 'none';

    this.speakerLabel = document.createElement('span');
    this.speakerLabel.className = 'npc-chatter-speaker';

    this.speechText = document.createElement('p');
    this.speechText.className = 'npc-chatter-text';

    this.root.appendChild(this.speakerLabel);
    this.root.appendChild(this.speechText);
    options.parent.appendChild(this.root);

    this.unsubscribe.push(
      options.chatter.events.on('chatterSpoken', (c) => this.show(c)),
      options.chatter.events.on('chatterCleared', () => this.hide()),
    );
  }

  show(chatter: ActiveChatter): void {
    this.speakerLabel.textContent = chatter.speakerName;
    this.speechText.textContent = `"${chatter.text}"`;
    this.root.style.display = 'flex';
    this.root.classList.add('visible');
  }

  hide(): void {
    this.root.classList.remove('visible');
    this.root.style.display = 'none';
  }

  dispose(): void {
    this.unsubscribe.forEach((u) => u());
    this.unsubscribe.length = 0;
    this.root.remove();
  }
}
