import * as THREE from 'three';
import {
  CLOTHING_COLORS,
  DEFAULT_APPEARANCE,
  HAIRSTYLES,
  SKIN_TONE_COLORS,
  type HairstyleId,
  type PlayerAppearanceConfig,
} from './appearance';

/**
 * 3D visual representation of the player character.
 * Uses procedural blockout primitives, material/color swaps, and clearly
 * structured hierarchy that proves the appearance pipeline before final binary assets exist.
 *
 * ASSET HOOK:
 * When glTF/GLB rigged character models become available (e.g. models/characters/voter_male.glb),
 * replace this procedural blockout hierarchy with the loaded glTF scene while preserving
 * the `setAppearance(config)` interface and material/mesh bindings.
 */
export class PlayerCharacter {
  readonly root = new THREE.Group();

  private config: PlayerAppearanceConfig = { ...DEFAULT_APPEARANCE };

  // Materials
  private readonly skinMaterial: THREE.MeshStandardMaterial;
  private readonly shirtMaterial: THREE.MeshStandardMaterial;
  private readonly pantsMaterial: THREE.MeshStandardMaterial;
  private readonly shoesMaterial: THREE.MeshStandardMaterial;
  private readonly hairMaterial: THREE.MeshStandardMaterial;

  // Geometry tracking for disposal
  private readonly disposables: { dispose(): void }[] = [];

  // Procedural body parts
  private readonly torsoGroup = new THREE.Group();
  private readonly chestMesh: THREE.Mesh;
  private readonly waistMesh: THREE.Mesh;
  private readonly headGroup = new THREE.Group();
  private readonly hairMeshes = new Map<HairstyleId, THREE.Object3D>();
  private readonly ballotMesh: THREE.Mesh;

  constructor(initialConfig?: PlayerAppearanceConfig) {
    this.root.name = 'PlayerCharacter';

    // Base materials
    this.skinMaterial = new THREE.MeshStandardMaterial({
      color: SKIN_TONE_COLORS[DEFAULT_APPEARANCE.skinTone].hex,
      roughness: 0.7,
    });
    this.shirtMaterial = new THREE.MeshStandardMaterial({
      color: CLOTHING_COLORS[DEFAULT_APPEARANCE.clothing].shirt,
      roughness: 0.6,
    });
    this.pantsMaterial = new THREE.MeshStandardMaterial({
      color: CLOTHING_COLORS[DEFAULT_APPEARANCE.clothing].pants,
      roughness: 0.8,
    });
    this.shoesMaterial = new THREE.MeshStandardMaterial({
      color: 0x1c1e21,
      roughness: 0.5,
    });
    this.hairMaterial = new THREE.MeshStandardMaterial({
      color: 0x12100e,
      roughness: 0.9,
    });

    this.disposables.push(
      this.skinMaterial,
      this.shirtMaterial,
      this.pantsMaterial,
      this.shoesMaterial,
      this.hairMaterial,
    );

    // Build Character Hierarchy
    // 1. Torso & Hips
    const chestGeo = new THREE.BoxGeometry(0.55, 0.45, 0.3);
    this.chestMesh = new THREE.Mesh(chestGeo, this.shirtMaterial);
    this.chestMesh.position.y = 1.35;
    this.chestMesh.castShadow = true;
    this.disposables.push(chestGeo);

    const waistGeo = new THREE.BoxGeometry(0.48, 0.3, 0.28);
    this.waistMesh = new THREE.Mesh(waistGeo, this.pantsMaterial);
    this.waistMesh.position.y = 1.0;
    this.waistMesh.castShadow = true;
    this.disposables.push(waistGeo);

    this.torsoGroup.add(this.chestMesh, this.waistMesh);
    this.root.add(this.torsoGroup);

    // 2. Legs & Shoes
    const legGeo = new THREE.BoxGeometry(0.18, 0.8, 0.2);
    const shoeGeo = new THREE.BoxGeometry(0.2, 0.12, 0.3);
    this.disposables.push(legGeo, shoeGeo);

    const leftLeg = new THREE.Mesh(legGeo, this.pantsMaterial);
    leftLeg.position.set(-0.14, 0.45, 0);
    leftLeg.castShadow = true;

    const rightLeg = new THREE.Mesh(legGeo, this.pantsMaterial);
    rightLeg.position.set(0.14, 0.45, 0);
    rightLeg.castShadow = true;

    const leftShoe = new THREE.Mesh(shoeGeo, this.shoesMaterial);
    leftShoe.position.set(-0.14, 0.06, 0.05);
    leftShoe.castShadow = true;

    const rightShoe = new THREE.Mesh(shoeGeo, this.shoesMaterial);
    rightShoe.position.set(0.14, 0.06, 0.05);
    rightShoe.castShadow = true;

    this.root.add(leftLeg, rightLeg, leftShoe, rightShoe);

    // 3. Arms & Hands
    const upperArmGeo = new THREE.BoxGeometry(0.14, 0.35, 0.16);
    const forearmGeo = new THREE.BoxGeometry(0.12, 0.35, 0.14);
    this.disposables.push(upperArmGeo, forearmGeo);

    const leftUpperArm = new THREE.Mesh(upperArmGeo, this.shirtMaterial);
    leftUpperArm.position.set(-0.36, 1.35, 0);
    leftUpperArm.castShadow = true;

    const rightUpperArm = new THREE.Mesh(upperArmGeo, this.shirtMaterial);
    rightUpperArm.position.set(0.36, 1.35, 0);
    rightUpperArm.castShadow = true;

    const leftForearm = new THREE.Mesh(forearmGeo, this.skinMaterial);
    leftForearm.position.set(-0.36, 1.02, 0);
    leftForearm.castShadow = true;

    const rightForearm = new THREE.Mesh(forearmGeo, this.skinMaterial);
    rightForearm.position.set(0.36, 1.02, 0);
    rightForearm.castShadow = true;

    // 3b. Placeholder ballot paper in hand
    const ballotGeo = new THREE.BoxGeometry(0.12, 0.16, 0.005);
    const ballotMat = new THREE.MeshStandardMaterial({
      color: 0xfdfdfd,
      roughness: 0.4,
    });
    this.ballotMesh = new THREE.Mesh(ballotGeo, ballotMat);
    this.ballotMesh.position.set(0.38, 0.85, 0.08);
    this.ballotMesh.rotation.set(0.2, 0, -0.15);
    this.ballotMesh.castShadow = true;
    this.ballotMesh.visible = false;
    this.disposables.push(ballotGeo, ballotMat);

    this.torsoGroup.add(leftUpperArm, rightUpperArm, leftForearm, rightForearm, this.ballotMesh);

    // 4. Head & Neck
    const neckGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.12, 12);
    const neckMesh = new THREE.Mesh(neckGeo, this.skinMaterial);
    neckMesh.position.y = 1.62;
    this.disposables.push(neckGeo);

    const headGeo = new THREE.SphereGeometry(0.18, 16, 16);
    const headMesh = new THREE.Mesh(headGeo, this.skinMaterial);
    headMesh.position.y = 1.8;
    headMesh.castShadow = true;
    this.disposables.push(headGeo);

    this.headGroup.add(neckMesh, headMesh);
    this.root.add(this.headGroup);

    // 5. Hairstyles
    this.buildHairstyles();

    // Apply initial config
    if (initialConfig) {
      this.setAppearance(initialConfig);
    } else {
      this.applyAppearance();
    }
  }

  get appearance(): PlayerAppearanceConfig {
    return { ...this.config };
  }

  /** True while the player character is visibly holding the official ballot paper. */
  get hasBallot(): boolean {
    return this.ballotMesh.visible;
  }

  /** Shows or hides the paper placeholder attached to the player's hand. */
  setHasBallot(visible: boolean): void {
    this.ballotMesh.visible = visible;
  }

  setAppearance(config: PlayerAppearanceConfig): void {
    this.config = { ...config };
    this.applyAppearance();
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
    this.hairMeshes.clear();
    this.root.clear();
  }

  private buildHairstyles(): void {
    // Hairstyle 1: Short Fade (curved top cap with clean tapered sides)
    const fadeGeo = new THREE.SphereGeometry(0.19, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.42);
    const fadeMesh = new THREE.Mesh(fadeGeo, this.hairMaterial);
    fadeMesh.position.set(0, 1.83, 0);
    this.disposables.push(fadeGeo);
    this.headGroup.add(fadeMesh);
    this.hairMeshes.set('short_fade', fadeMesh);

    // Hairstyle 2: Buzz Cut (tight close-cropped skullcap)
    const buzzGeo = new THREE.SphereGeometry(0.184, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.45);
    const buzzMesh = new THREE.Mesh(buzzGeo, this.hairMaterial);
    buzzMesh.position.set(0, 1.815, 0);
    this.disposables.push(buzzGeo);
    this.headGroup.add(buzzMesh);
    this.hairMeshes.set('buzz', buzzMesh);

    // Hairstyle 3: Braids / Cornrows (patterned rows flowing back)
    const braidsGroup = new THREE.Group();
    braidsGroup.position.set(0, 1.8, 0);
    for (let i = -2; i <= 2; i++) {
      const braidRowGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.28, 8);
      braidRowGeo.rotateX(Math.PI / 2.3);
      const rowMesh = new THREE.Mesh(braidRowGeo, this.hairMaterial);
      rowMesh.position.set(i * 0.05, 0.08, -0.04);
      this.disposables.push(braidRowGeo);
      braidsGroup.add(rowMesh);
    }
    this.headGroup.add(braidsGroup);
    this.hairMeshes.set('braids', braidsGroup);

    // Hairstyle 4: Afro (voluminous rounded afro puff)
    const afroGeo = new THREE.SphereGeometry(0.23, 16, 14);
    const afroMesh = new THREE.Mesh(afroGeo, this.hairMaterial);
    afroMesh.position.set(0, 1.87, -0.02);
    this.disposables.push(afroGeo);
    this.headGroup.add(afroMesh);
    this.hairMeshes.set('afro', afroMesh);
  }

  private applyAppearance(): void {
    // 1. Skin tone
    const skinColor = SKIN_TONE_COLORS[this.config.skinTone];
    this.skinMaterial.color.setHex(skinColor.hex);

    // 2. Clothing preset
    const clothing = CLOTHING_COLORS[this.config.clothing];
    this.shirtMaterial.color.setHex(clothing.shirt);
    this.pantsMaterial.color.setHex(clothing.pants);

    // 3. Body preset proportions (male vs female silhouette)
    if (this.config.body === 'female') {
      // Tapered chest, slightly wider hips, proportionate waist
      this.chestMesh.scale.set(0.9, 0.95, 0.95);
      this.waistMesh.scale.set(1.08, 0.95, 1.05);
      this.torsoGroup.position.y = -0.03;
      this.headGroup.position.y = -0.03;
    } else {
      // Broader shoulders/chest, straighter waist
      this.chestMesh.scale.set(1.05, 1.0, 1.0);
      this.waistMesh.scale.set(1.0, 1.0, 1.0);
      this.torsoGroup.position.y = 0;
      this.headGroup.position.y = 0;
    }

    // 4. Hairstyle visibility
    for (const style of HAIRSTYLES) {
      const mesh = this.hairMeshes.get(style);
      if (mesh) {
        mesh.visible = style === this.config.hair;
      }
    }
  }
}
