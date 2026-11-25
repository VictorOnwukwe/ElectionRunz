import * as THREE from 'three';
import type { QueueSystem } from '../election/queue/QueueSystem';

interface Label {
  readonly sprite: THREE.Sprite;
  readonly canvas: HTMLCanvasElement;
  readonly texture: THREE.CanvasTexture;
  text: string;
}

/**
 * Development-only: floats "slot number + occupant id" above every queue slot,
 * so the line can be checked at a glance. Redraws a label only when its text
 * changes. Create it only when debug is enabled.
 */
export class QueueDebugView {
  readonly root = new THREE.Group();

  private readonly labels: Label[] = [];

  constructor(private readonly queue: QueueSystem) {
    this.root.name = 'QueueDebugView';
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
      this.labels.push({ sprite, canvas, texture, text: '' });
    }
    this.update();
  }

  update(): void {
    const slots = this.queue.snapshot().slots;
    slots.forEach((s, i) => {
      const label = this.labels[i];
      if (!label) return;
      const text = `${s.slot}  ${s.occupant ?? '-'}`;
      if (text === label.text) return;
      label.text = text;
      const ctx = label.canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, 256, 64);
      ctx.fillStyle = s.occupant === 'player' ? 'rgba(20,110,60,0.85)' : 'rgba(15,20,28,0.6)';
      ctx.fillRect(0, 0, 256, 64);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 30px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 128, 34);
      label.texture.needsUpdate = true;
    });
  }

  dispose(): void {
    for (const l of this.labels) {
      l.sprite.material.dispose();
      l.texture.dispose();
    }
    this.labels.length = 0;
    this.root.clear();
  }
}
