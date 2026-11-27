import * as THREE from 'three';
import type { QueueSystem } from '../election/queue/QueueSystem';

interface Label {
  readonly sprite: THREE.Sprite;
  readonly canvas: HTMLCanvasElement;
  readonly texture: THREE.CanvasTexture;
  text: string;
}

/**
 * Development-only: floats status indicators above queue slots and civilian NPCs,
 * inspecting NPC id, current voter state, movement target, ballot possession,
 * has-voted flag, and post-vote choice. Redraws a label only when its text changes.
 */
export class QueueDebugView {
  readonly root = new THREE.Group();

  private readonly slotLabels: Label[] = [];
  private readonly civilianLabels: Label[] = [];

  constructor(private readonly queue: QueueSystem) {
    this.root.name = 'QueueDebugView';

    // 1. Slot labels
    for (let i = 0; i < queue.capacity; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 64;
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const material = new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true });
      const sprite = new THREE.Sprite(material);
      const pose = queue.slotPose(i);
      sprite.position.set(pose.x + 0.9, 2.1, pose.z);
      sprite.scale.set(1.0, 0.25, 1);
      sprite.renderOrder = 999;
      this.root.add(sprite);
      this.slotLabels.push({ sprite, canvas, texture, text: '' });
    }

    // 2. Civilian voter lifecycle labels
    for (const civilian of queue.civilians) {
      const canvas = document.createElement('canvas');
      canvas.width = 384;
      canvas.height = 64;
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const material = new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true });
      const sprite = new THREE.Sprite(material);
      sprite.position.set(civilian.x, 2.4, civilian.z);
      sprite.scale.set(1.5, 0.25, 1);
      sprite.renderOrder = 999;
      this.root.add(sprite);
      this.civilianLabels.push({ sprite, canvas, texture, text: '' });
    }

    this.update();
  }

  update(): void {
    // 1. Update queue slot labels
    const slots = this.queue.snapshot().slots;
    slots.forEach((s, i) => {
      const label = this.slotLabels[i];
      if (!label) return;
      const stateBadge = s.state === 'occupied' ? 'OCC' : (s.state === 'reserved' ? 'RES' : 'FREE');
      const text = `${s.slot} ${s.occupant ?? '-'} [${stateBadge}]`;
      if (text === label.text) return;
      label.text = text;
      const ctx = label.canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, 256, 64);
      ctx.fillStyle = s.occupant === 'player' ? 'rgba(20,110,60,0.85)' : (s.state === 'occupied' ? 'rgba(15,20,28,0.8)' : 'rgba(30,35,45,0.5)');
      ctx.fillRect(0, 0, 256, 64);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 128, 34);
      label.texture.needsUpdate = true;
    });

    // 2. Update civilian floating lifecycle labels
    const civilians = this.queue.civilians;
    for (let i = civilians.length; i < this.civilianLabels.length; i++) {
      this.civilianLabels[i]!.sprite.visible = false;
    }
    civilians.forEach((c, i) => {
      const label = this.civilianLabels[i];
      if (!label) return;
      label.sprite.visible = c.state !== 'departed';
      if (!label.sprite.visible) return;

      label.sprite.position.set(c.x, 2.35, c.z);

      const targetStr = `${c.currentTarget.x.toFixed(1)},${c.currentTarget.z.toFixed(1)}`;
      const ballotStr = c.hasBallot ? 'B' : '-';
      const votedStr = c.hasVoted ? 'V' : '-';
      const choiceStr = c.postVoteChoice === 'leave' ? 'L' : 'O';
      const text = `${c.id} ${c.state} [${ballotStr}|${votedStr}|${choiceStr}] >${targetStr}`;

      if (text === label.text) return;
      label.text = text;

      const ctx = label.canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, 384, 64);
      ctx.fillStyle = c.hasVoted ? 'rgba(30,80,120,0.85)' : 'rgba(25,35,45,0.75)';
      ctx.fillRect(0, 0, 384, 64);
      ctx.fillStyle = c.hasBallot ? '#ffe082' : '#ffffff';
      ctx.font = 'bold 22px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 192, 34);
      label.texture.needsUpdate = true;
    });
  }

  dispose(): void {
    for (const l of [...this.slotLabels, ...this.civilianLabels]) {
      l.sprite.material.dispose();
      l.texture.dispose();
    }
    this.slotLabels.length = 0;
    this.civilianLabels.length = 0;
    this.root.clear();
  }
}
