import * as THREE from 'three';
import { type BoxCollider } from './collision';

/**
 * 3D visual blockout of Polling Unit 01 (Community Primary School).
 * Fictional Nigerian public primary school polling location.
 * Provides clear sightlines, walkable space, and immediate readability:
 * - Roadside approach & gate entrance (South)
 * - Open compound courtyard (Center)
 * - Polling canopy, voter queue, official desk, voting booth, and ballot box (East)
 * - School classroom block (North)
 * - Shade trees and civilian waiting area (West)
 */
export class PollingUnitBlockout {
  readonly root = new THREE.Group();
  readonly colliders: BoxCollider[] = [];

  private readonly disposables: { dispose(): void }[] = [];
  private depositedPaper: THREE.Mesh | null = null;
  private paperAnimElapsed = 0;
  private readonly paperAnimDuration = 0.35;
  private readonly paperStartY = 1.18;
  private readonly paperTargetY = 0.74;

  constructor() {
    this.root.name = 'PollingUnitBlockout';
    this.buildGround();
    this.buildBoundaryWallsAndGate();
    this.buildSchoolBuilding();
    this.buildPollingCanopyAndStations();
    this.buildEnvironmentalProps();
  }

  dispose(): void {
    this.clearDepositedPaper();
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
    this.root.clear();
    this.colliders.length = 0;
  }

  /**
   * Places a folded paper ballot inside the transparent ballot box.
   * If animate is true, it slides down from the lid slot over a short duration.
   */
  depositPaper(animate = true): void {
    if (this.depositedPaper) {
      this.clearDepositedPaper();
    }

    const paperGeo = new THREE.BoxGeometry(0.18, 0.003, 0.12);
    const paperMat = new THREE.MeshStandardMaterial({
      color: 0xf5f0eb,
      roughness: 0.9,
    });
    const paper = new THREE.Mesh(paperGeo, paperMat);
    paper.rotation.set(0.1, 0.4, -0.05);

    if (animate) {
      paper.position.set(5.2, this.paperStartY, -1.0);
      this.paperAnimElapsed = 0;
    } else {
      paper.position.set(5.2, this.paperTargetY, -1.0);
      this.paperAnimElapsed = this.paperAnimDuration;
    }

    this.root.add(paper);
    this.depositedPaper = paper;
  }

  /** Removes any deposited paper from the ballot box (used on reset). */
  clearDepositedPaper(): void {
    if (this.depositedPaper) {
      this.root.remove(this.depositedPaper);
      this.depositedPaper.geometry.dispose();
      (this.depositedPaper.material as THREE.Material).dispose();
      this.depositedPaper = null;
    }
  }

  get hasDepositedPaper(): boolean {
    return this.depositedPaper !== null;
  }

  update(dt: number): void {
    if (this.depositedPaper && this.paperAnimElapsed < this.paperAnimDuration) {
      this.paperAnimElapsed = Math.min(this.paperAnimDuration, this.paperAnimElapsed + dt);
      const t = this.paperAnimElapsed / this.paperAnimDuration;
      const easeT = t * t;
      this.depositedPaper.position.y = this.paperStartY + (this.paperTargetY - this.paperStartY) * easeT;
    }
  }

  private buildGround(): void {
    // 1. School Compound Ground: Laterite sandy dirt
    const compoundGeo = new THREE.PlaneGeometry(36, 30);
    const compoundMat = new THREE.MeshStandardMaterial({
      color: 0x9e7b56, // Natural laterite earth tone
      roughness: 0.95,
    });
    const compound = new THREE.Mesh(compoundGeo, compoundMat);
    compound.rotation.x = -Math.PI / 2;
    compound.position.set(0, 0, 0); // Spans X: [-18, 18], Z: [-15, 15]
    compound.receiveShadow = true;
    this.root.add(compound);
    this.disposables.push(compoundGeo, compoundMat);

    // 2. Roadside Surface: Asphalt Road outside the gate
    const roadGeo = new THREE.PlaneGeometry(50, 16);
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x2b2e32, // Dark asphalt
      roughness: 0.85,
    });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.01, 23); // Spans X: [-25, 25], Z: [15, 31]
    road.receiveShadow = true;
    this.root.add(road);
    this.disposables.push(roadGeo, roadMat);

    // 3. Road Curb / Drainage Channel Verge
    const curbGeo = new THREE.BoxGeometry(40, 0.15, 0.4);
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0x76797d,
      roughness: 0.9,
    });
    const curb = new THREE.Mesh(curbGeo, curbMat);
    curb.position.set(0, 0.075, 15.3);
    curb.receiveShadow = true;
    this.root.add(curb);
    this.disposables.push(curbGeo, curbMat);
  }

  private buildBoundaryWallsAndGate(): void {
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x828487, // Weathered cinderblock concrete
      roughness: 0.9,
    });
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x4f5358,
      roughness: 0.85,
    });
    this.disposables.push(wallMat, pillarMat);

    const wallHeight = 1.8;
    const wallThick = 0.3;

    // Front Wall Left (West of Gate): X: [-18, -2], Z: 15
    const frontWallLeftGeo = new THREE.BoxGeometry(16, wallHeight, wallThick);
    const frontWallLeft = new THREE.Mesh(frontWallLeftGeo, wallMat);
    frontWallLeft.position.set(-10, wallHeight / 2, 15);
    frontWallLeft.castShadow = true;
    frontWallLeft.receiveShadow = true;
    this.root.add(frontWallLeft);
    this.disposables.push(frontWallLeftGeo);
    this.colliders.push({
      id: 'wall_front_left',
      minX: -18,
      maxX: -2,
      minZ: 15 - wallThick / 2,
      maxZ: 15 + wallThick / 2,
    });

    // Front Wall Right (East of Gate): X: [2, 18], Z: 15
    const frontWallRightGeo = new THREE.BoxGeometry(16, wallHeight, wallThick);
    const frontWallRight = new THREE.Mesh(frontWallRightGeo, wallMat);
    frontWallRight.position.set(10, wallHeight / 2, 15);
    frontWallRight.castShadow = true;
    frontWallRight.receiveShadow = true;
    this.root.add(frontWallRight);
    this.disposables.push(frontWallRightGeo);
    this.colliders.push({
      id: 'wall_front_right',
      minX: 2,
      maxX: 18,
      minZ: 15 - wallThick / 2,
      maxZ: 15 + wallThick / 2,
    });

    // Gate Pillars: Left (X = -2) and Right (X = +2)
    const pillarGeo = new THREE.BoxGeometry(0.7, 2.4, 0.7);
    this.disposables.push(pillarGeo);

    const pillarLeft = new THREE.Mesh(pillarGeo, pillarMat);
    pillarLeft.position.set(-2, 1.2, 15);
    pillarLeft.castShadow = true;
    pillarLeft.receiveShadow = true;
    this.root.add(pillarLeft);

    const pillarRight = new THREE.Mesh(pillarGeo, pillarMat);
    pillarRight.position.set(2, 1.2, 15);
    pillarRight.castShadow = true;
    pillarRight.receiveShadow = true;
    this.root.add(pillarRight);

    // West Side Wall: X: -18, Z: [-18, 15]
    const westWallGeo = new THREE.BoxGeometry(wallThick, wallHeight, 33);
    const westWall = new THREE.Mesh(westWallGeo, wallMat);
    westWall.position.set(-18, wallHeight / 2, -1.5);
    westWall.castShadow = true;
    this.root.add(westWall);
    this.disposables.push(westWallGeo);
    this.colliders.push({
      id: 'wall_west',
      minX: -18 - wallThick / 2,
      maxX: -18 + wallThick / 2,
      minZ: -18,
      maxZ: 15,
    });

    // East Side Wall with partial opening for future incident path
    // North section: Z: [-18, -1]
    const eastWallNorthGeo = new THREE.BoxGeometry(wallThick, wallHeight, 17);
    const eastWallNorth = new THREE.Mesh(eastWallNorthGeo, wallMat);
    eastWallNorth.position.set(18, wallHeight / 2, -9.5);
    eastWallNorth.castShadow = true;
    this.root.add(eastWallNorth);
    this.disposables.push(eastWallNorthGeo);
    this.colliders.push({
      id: 'wall_east_north',
      minX: 18 - wallThick / 2,
      maxX: 18 + wallThick / 2,
      minZ: -18,
      maxZ: -1,
    });

    // South section: Z: [3, 15] (Gap from Z: -1 to 3 is the breach)
    const eastWallSouthGeo = new THREE.BoxGeometry(wallThick, wallHeight, 12);
    const eastWallSouth = new THREE.Mesh(eastWallSouthGeo, wallMat);
    eastWallSouth.position.set(18, wallHeight / 2, 9);
    eastWallSouth.castShadow = true;
    this.root.add(eastWallSouth);
    this.disposables.push(eastWallSouthGeo);
    this.colliders.push({
      id: 'wall_east_south',
      minX: 18 - wallThick / 2,
      maxX: 18 + wallThick / 2,
      minZ: 3,
      maxZ: 15,
    });
  }

  private buildSchoolBuilding(): void {
    // Primary school classroom block: single-story L-shaped mass at North (Z: -18 to -12)
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xd9c8aa, // Cream public school plaster
      roughness: 0.9,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x6e4334, // Corrugated iron rust-red roof
      roughness: 0.8,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x1e4e38, // Green trim / baseboard
      roughness: 0.7,
    });
    this.disposables.push(wallMat, roofMat, trimMat);

    // Main classroom body: 28m wide, 4.0m high, 5m deep
    const bodyGeo = new THREE.BoxGeometry(28, 4.0, 5);
    const body = new THREE.Mesh(bodyGeo, wallMat);
    body.position.set(0, 2.0, -15.5);
    body.castShadow = true;
    body.receiveShadow = true;
    this.root.add(body);
    this.disposables.push(bodyGeo);
    this.colliders.push({
      id: 'school_main_block',
      minX: -14,
      maxX: 14,
      minZ: -18,
      maxZ: -13,
    });

    // Pitched Roof
    const roofGeo = new THREE.ConeGeometry(17, 2.2, 4);
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.scale.set(1.2, 1, 0.45);
    roof.position.set(0, 5.0, -15.5);
    roof.castShadow = true;
    this.root.add(roof);
    this.disposables.push(roofGeo);

    // Front Veranda Roof extension & Pillars
    const verandaRoofGeo = new THREE.BoxGeometry(28, 0.25, 2.0);
    const verandaRoof = new THREE.Mesh(verandaRoofGeo, roofMat);
    verandaRoof.position.set(0, 3.8, -12);
    verandaRoof.castShadow = true;
    this.root.add(verandaRoof);
    this.disposables.push(verandaRoofGeo);

    // Veranda Pillars spaced every 5m along Z = -11
    const pillarGeo = new THREE.BoxGeometry(0.3, 3.8, 0.3);
    this.disposables.push(pillarGeo);
    const matrix = new THREE.Matrix4();
    const pillars = new THREE.InstancedMesh(pillarGeo, trimMat, 6);
    for (let i = 0; i < pillars.count; i++) {
      pillars.setMatrixAt(i, matrix.makeTranslation(-13 + i * 5.2, 1.9, -11.1));
    }
    pillars.castShadow = true;
    this.root.add(pillars);
    this.disposables.push(pillars);

    // Classroom Doors & Windows (Blockout visually indicating school frontage)
    const doorGeo = new THREE.BoxGeometry(1.2, 2.4, 0.1);
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x4a2e1b, roughness: 0.8 });
    this.disposables.push(doorGeo, doorMat);

    const windowGeo = new THREE.BoxGeometry(1.8, 1.4, 0.1);
    const windowMat = new THREE.MeshStandardMaterial({ color: 0x243342, roughness: 0.5 });
    this.disposables.push(windowGeo, windowMat);

    const classroomCenters = [-9, -3, 3, 9];
    const doors = new THREE.InstancedMesh(doorGeo, doorMat, classroomCenters.length);
    const windows = new THREE.InstancedMesh(windowGeo, windowMat, classroomCenters.length * 2);
    classroomCenters.forEach((x, i) => {
      doors.setMatrixAt(i, matrix.makeTranslation(x, 1.2, -12.9));
      windows.setMatrixAt(2 * i, matrix.makeTranslation(x - 1.6, 2, -12.9));
      windows.setMatrixAt(2 * i + 1, matrix.makeTranslation(x + 1.6, 2, -12.9));
    });
    this.root.add(doors, windows);
    this.disposables.push(doors, windows);

    // Polling Unit Signboard above central veranda
    const signGeo = new THREE.BoxGeometry(6.5, 0.9, 0.12);
    const signMat = new THREE.MeshStandardMaterial({
      color: 0x0f3b26, // Green INEC/civic board
      roughness: 0.6,
    });
    const sign = new THREE.Mesh(signGeo, signMat);
    sign.position.set(0, 4.3, -10.9);
    sign.castShadow = true;
    this.root.add(sign);
    this.disposables.push(signGeo, signMat);
  }

  private buildPollingCanopyAndStations(): void {
    // 1. Polling Canopy (Large Green Electoral Tent at X: 3.5, Z: -3.0)
    const canopyCenter = { x: 3.5, z: -3.5 };
    const width = 6.0;
    const depth = 4.5;
    const height = 2.7;

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0xbdc3c7, // Silver galvanized steel poles
      metalness: 0.4,
      roughness: 0.4,
    });
    const fabricMat = new THREE.MeshStandardMaterial({
      color: 0x1b4332, // Dark forest green polling canopy
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    this.disposables.push(frameMat, fabricMat);

    // 4 Canopy Corner Poles
    const poleGeo = new THREE.CylinderGeometry(0.04, 0.04, height, 8);
    this.disposables.push(poleGeo);

    const halfW = width / 2;
    const halfD = depth / 2;
    const corners = [
      { x: canopyCenter.x - halfW, z: canopyCenter.z - halfD },
      { x: canopyCenter.x + halfW, z: canopyCenter.z - halfD },
      { x: canopyCenter.x - halfW, z: canopyCenter.z + halfD },
      { x: canopyCenter.x + halfW, z: canopyCenter.z + halfD },
    ];

    for (const c of corners) {
      const pole = new THREE.Mesh(poleGeo, frameMat);
      pole.position.set(c.x, height / 2, c.z);
      pole.castShadow = true;
      this.root.add(pole);
    }

    // Canopy Roof (Slight pyramid canvas roof)
    const roofCanvasGeo = new THREE.ConeGeometry(4.2, 0.9, 4);
    roofCanvasGeo.rotateY(Math.PI / 4);
    const roofCanvas = new THREE.Mesh(roofCanvasGeo, fabricMat);
    roofCanvas.scale.set(width / 5.6, 1, depth / 5.6);
    roofCanvas.position.set(canopyCenter.x, height + 0.45, canopyCenter.z);
    roofCanvas.castShadow = true;
    this.root.add(roofCanvas);
    this.disposables.push(roofCanvasGeo);

    // 2. Election Official Desk (Under canopy)
    const tableMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.7 });
    const tableGeo = new THREE.BoxGeometry(2.4, 0.75, 0.7);
    const table = new THREE.Mesh(tableGeo, tableMat);
    table.position.set(3.5, 0.375, -4.0);
    table.castShadow = true;
    table.receiveShadow = true;
    this.root.add(table);
    this.disposables.push(tableMat, tableGeo);

    // Table collider
    this.colliders.push({
      id: 'official_table',
      minX: 3.5 - 1.2,
      maxX: 3.5 + 1.2,
      minZ: -4.0 - 0.35,
      maxZ: -4.0 + 0.35,
    });

    // Official register and BVAS device props on table
    const registerGeo = new THREE.BoxGeometry(0.5, 0.05, 0.35);
    const registerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
    const register = new THREE.Mesh(registerGeo, registerMat);
    register.position.set(2.8, 0.78, -4.0);
    this.root.add(register);

    const bvasGeo = new THREE.BoxGeometry(0.22, 0.06, 0.16);
    const bvasMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3 });
    const bvas = new THREE.Mesh(bvasGeo, bvasMat);
    bvas.position.set(3.5, 0.78, -4.0);
    this.root.add(bvas);
    this.disposables.push(registerGeo, registerMat, bvasGeo, bvasMat);

    // 3 Chairs behind table for officials
    const chairMat = new THREE.MeshStandardMaterial({ color: 0x34495e, roughness: 0.6 });
    const chairGeo = new THREE.BoxGeometry(0.42, 0.85, 0.42);
    this.disposables.push(chairMat, chairGeo);
    for (const x of [2.5, 3.5, 4.5]) {
      const chair = new THREE.Mesh(chairGeo, chairMat);
      chair.position.set(x, 0.425, -5.0);
      chair.castShadow = true;
      this.root.add(chair);
    }

    // 3. Waiting / Queue Guide Line (Painted guide / Stanchion guides)
    const lineMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const lineGeo = new THREE.BoxGeometry(0.12, 0.02, 7.5);
    const queueLine = new THREE.Mesh(lineGeo, lineMat);
    queueLine.position.set(3.5, 0.01, 1.8);
    this.root.add(queueLine);
    this.disposables.push(lineMat, lineGeo);

    // 4. Private Voting Booth (Cardboard / Partition Screen at X: 6.8, Z: -3.6)
    const boothMat = new THREE.MeshStandardMaterial({
      color: 0xc49a45, // Sturdy corrugated brown cardboard/wood booth
      roughness: 0.8,
    });
    const boothPanelGeo = new THREE.BoxGeometry(0.8, 1.5, 0.05);
    const boothDeskGeo = new THREE.BoxGeometry(0.8, 0.05, 0.6);
    this.disposables.push(boothMat, boothPanelGeo, boothDeskGeo);

    const boothBack = new THREE.Mesh(boothPanelGeo, boothMat);
    boothBack.position.set(6.8, 1.0, -3.9);
    boothBack.castShadow = true;

    const boothDesk = new THREE.Mesh(boothDeskGeo, boothMat);
    boothDesk.position.set(6.8, 0.95, -3.6);
    boothDesk.castShadow = true;

    this.root.add(boothBack, boothDesk);
    this.colliders.push({
      id: 'voting_booth',
      minX: 6.8 - 0.45,
      maxX: 6.8 + 0.45,
      minZ: -3.9 - 0.2,
      maxZ: -3.6 + 0.35,
    });

    // 5. Ballot Box Station (Visible pedestal + translucent ballot box at X: 5.2, Z: -1.0)
    const standMat = new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.7 });
    const standGeo = new THREE.CylinderGeometry(0.3, 0.35, 0.7, 12);
    const stand = new THREE.Mesh(standGeo, standMat);
    stand.position.set(5.2, 0.35, -1.0);
    stand.castShadow = true;
    stand.receiveShadow = true;
    this.root.add(stand);

    // Ballot Box with Green INEC Lid
    const boxBodyGeo = new THREE.BoxGeometry(0.42, 0.42, 0.42);
    const boxBodyMat = new THREE.MeshStandardMaterial({
      color: 0xe0e6ed,
      roughness: 0.3,
      transparent: true,
      opacity: 0.85,
    });
    const ballotBox = new THREE.Mesh(boxBodyGeo, boxBodyMat);
    ballotBox.position.set(5.2, 0.91, -1.0);
    ballotBox.castShadow = true;

    const boxLidGeo = new THREE.BoxGeometry(0.46, 0.06, 0.46);
    const boxLidMat = new THREE.MeshStandardMaterial({ color: 0x1b4332, roughness: 0.5 });
    const boxLid = new THREE.Mesh(boxLidGeo, boxLidMat);
    boxLid.position.set(5.2, 1.14, -1.0);
    boxLid.castShadow = true;

    this.root.add(ballotBox, boxLid);
    this.disposables.push(standMat, standGeo, boxBodyGeo, boxBodyMat, boxLidGeo, boxLidMat);

    this.colliders.push({
      id: 'ballot_box_stand',
      minX: 5.2 - 0.35,
      maxX: 5.2 + 0.35,
      minZ: -1.0 - 0.35,
      maxZ: -1.0 + 0.35,
    });
  }

  private buildEnvironmentalProps(): void {
    // 1. Large Shade Tree (West Courtyard: X: -8.0, Z: 2.0)
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4e3629, roughness: 0.9 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2e5c38, roughness: 0.85 });
    this.disposables.push(trunkMat, foliageMat);

    const trunkGeo = new THREE.CylinderGeometry(0.4, 0.6, 3.5, 8);
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.set(-8.0, 1.75, 2.0);
    trunk.castShadow = true;
    this.root.add(trunk);
    this.disposables.push(trunkGeo);

    // Tree Trunk Collider
    this.colliders.push({
      id: 'tree_trunk_west',
      minX: -8.0 - 0.5,
      maxX: -8.0 + 0.5,
      minZ: 2.0 - 0.5,
      maxZ: 2.0 + 0.5,
    });

    const foliageGeo = new THREE.SphereGeometry(3.2, 8, 8);
    const foliage = new THREE.Mesh(foliageGeo, foliageMat);
    foliage.scale.set(1.2, 0.8, 1.2);
    foliage.position.set(-8.0, 4.2, 2.0);
    foliage.castShadow = true;
    this.root.add(foliage);
    this.disposables.push(foliageGeo);

    // 2. Plastic Waiting Chairs under tree (waiting for senior citizens / nursing mothers)
    const chairMat = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.7 });
    const chairGeo = new THREE.BoxGeometry(0.45, 0.8, 0.45);
    this.disposables.push(chairMat, chairGeo);

    for (const [x, z] of [
      [-7.0, 1.0],
      [-9.0, 1.0],
      [-8.0, 0.0],
    ]) {
      const chair = new THREE.Mesh(chairGeo, chairMat);
      chair.position.set(x, 0.4, z);
      chair.castShadow = true;
      this.root.add(chair);
    }

    // 3. Notice Board / PU Poster Stand (Near school gate entrance)
    const boardMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
    const boardGeo = new THREE.BoxGeometry(1.6, 1.2, 0.08);
    const board = new THREE.Mesh(boardGeo, boardMat);
    board.position.set(-3.5, 1.4, 13.8);
    board.castShadow = true;
    this.root.add(board);
    this.disposables.push(boardMat, boardGeo);
  }
}
