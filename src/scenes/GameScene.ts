import { addAmbientBackdrop, burstFX } from '../ui/GameFX';
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { GAME_CONSTANTS, GameState, PALETTE, SCENES } from '../config/constants';
import { platformAdapter } from '../platform';
import { saveManager } from '../storage/SaveManager';
import { formatScore, getTextResolution } from '../utils/helpers';

export class GameScene extends Phaser.Scene {
  private state: GameState = 'PLAYING';
  private gfx!: Phaser.GameObjects.Graphics;
  private hudText!: Phaser.GameObjects.Text;
  private size = 5;
  private player = { r: 0, c: 0 };
  private goals: Array<{ r: number; c: number; done: boolean }> = [];
  private level = 1; private score = 0;
  constructor() { super(SCENES.GAME); }
  public create(): void {
    this.cameras.main.setBackgroundColor(PALETTE.bgDeep);
    addAmbientBackdrop(this, PALETTE.accent, 14);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (this.state === 'PLAYING') burstFX(this, p.x, p.y, PALETTE.accent, 12); });
    this.state = 'PLAYING'; this.level = 1; this.score = 0;
    this.gfx = this.add.graphics();
    this.hudText = this.add.text(20, 18, '', { fontFamily: GAME_CONSTANTS.MONO_FAMILY, fontSize: '14px', fontStyle: 'bold', color: PALETTE.accentCss }).setResolution(getTextResolution()).setDepth(5);
    const pBtn = this.add.text(this.scale.width - 22, 22, '⏸', { fontSize: '22px', color: '#f8fafc' }).setOrigin(1, 0).setInteractive({ useHandCursor: true }).setDepth(5);
    pBtn.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => { e.stopPropagation(); this.pauseGame(); });
    this.loadLevel();
    const onKey = (e: KeyboardEvent) => {
      if (this.state !== 'PLAYING') return;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') this.slide(-1, 0);
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') this.slide(1, 0);
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.slide(0, -1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.slide(0, 1);
      else if (e.code === 'KeyR') this.loadLevel();
      else if (e.code === 'Escape' || e.code === 'KeyP') this.pauseGame();
    };
    window.addEventListener('keydown', onKey); this.events.once('shutdown', () => window.removeEventListener('keydown', onKey));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.state !== 'PLAYING') return;
      const dx = p.x - this.scale.width / 2; const dy = p.y - this.scale.height / 2;
      if (Math.abs(dx) > Math.abs(dy)) this.slide(0, dx > 0 ? 1 : -1); else this.slide(dy > 0 ? 1 : -1, 0);
    });
    platformAdapter.reportGameStart(); this.expose();
  }
  private loadLevel(): void {
    this.player = { r: 0, c: 0 };
    this.goals = [{ r: 0, c: 4, done: false }, { r: 4, c: 4, done: false }, { r: 4, c: 0, done: false }];
    this.render();
  }
  private slide(dr: number, dc: number): void {
    audioManager.unlock(); audioManager.playClick();
    let r = this.player.r; let c = this.player.c;
    while (true) {
      const nr = r + dr; const nc = c + dc;
      if (nr < 0 || nr >= this.size || nc < 0 || nc >= this.size) break;
      const hitWall = this.goals.some((g) => g.done && g.r === nr && g.c === nc);
      if (hitWall) break;
      r = nr; c = nc;
      const goal = this.goals.find((g) => !g.done && g.r === r && g.c === c);
      if (goal) { goal.done = true; this.score += 50; break; }
    }
    this.player = { r, c };
    if (this.goals.every((g) => g.done)) {
      this.level += 1;
      if (this.level > 4) {
        this.state = 'GAME_OVER';
        const isNewBest = saveManager.recordRun(this.score, this.score, 0);
        platformAdapter.reportScore(this.score);
        this.scene.launch(SCENES.GAME_OVER, { score: this.score, bestScore: saveManager.getBestScore(), isNewBest, label: 'ALL DELIVERED!' });
      } else this.time.delayedCall(250, () => this.loadLevel());
    }
    this.render(); this.expose();
  }
  public pauseGame(): void { if (this.state !== 'PLAYING') return; this.state = 'PAUSED'; this.scene.pause(); this.scene.launch(SCENES.PAUSE); this.expose(); }
  public resumeFromPause(): void { if (this.state !== 'PAUSED') return; this.state = 'PLAYING'; this.scene.resume(); this.expose(); }
  private render(): void {
    const { width, height } = this.scale;
    const cell = Math.min(68, Math.floor((Math.min(width, height) - 140) / this.size));
    const gx = (width - cell * this.size) / 2; const gy = (height - cell * this.size) / 2 + 12;
    const g = this.gfx; g.clear(); 
    for (let r = 0; r < this.size; r++) for (let c = 0; c < this.size; c++) {
      g.fillStyle(PALETTE.panel, 1).fillRoundedRect(gx + c * cell + 3, gy + r * cell + 3, cell - 6, cell - 6, 8);
    }
    for (const goal of this.goals) {
      g.fillStyle(goal.done ? 0x334155 : 0xfbbf24, 1).fillRoundedRect(gx + goal.c * cell + 12, gy + goal.r * cell + 12, cell - 24, cell - 24, 8);
    }
    g.fillStyle(PALETTE.accent, 1).fillCircle(gx + this.player.c * cell + cell / 2, gy + this.player.r * cell + cell / 2, cell * 0.3);
    this.hudText.setText(`SHIFT ${this.level}/4 · ARROWS/TAP TO SLIDE · SCORE ${formatScore(this.score)}`);
  }
  private expose(): void { (window as unknown as Record<string, unknown>).__ICE_COURIER__ = { state: this.state, score: this.score, level: this.level }; }
}

