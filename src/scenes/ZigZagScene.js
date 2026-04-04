import { COLORS, GAME, ZIGZAG } from '../utils/Constants.js';

export default class ZigZagScene extends Phaser.Scene {
    constructor() {
        super('ZigZagScene');
    }

    create() {
        this.score = 0;
        this.alive = true;
        // Direction: 0 = moving right (+x, +y iso), 1 = moving left (-x, +y iso)
        this.direction = 0;
        this.platforms = [];
        this.ballProgress = 0;
        this.currentIndex = 0;

        const W = GAME.WIDTH;
        const H = GAME.HEIGHT;
        const TS = ZIGZAG.TILE_SIZE;

        // Background gradient
        const gfxBg = this.add.graphics();
        gfxBg.fillGradientStyle(0x1a0a2e, 0x1a0a2e, 0x3d1a6e, 0x3d1a6e, 1);
        gfxBg.fillRect(0, 0, W, H);

        // Container for world (we'll scroll by moving it)
        this.world = this.add.container(0, 0);

        // Generate initial platforms
        this.nextX = 0;
        this.nextY = 0;
        for (let i = 0; i < 60; i++) {
            this.addPlatform();
        }

        // Ball graphics
        this.ball = this.add.graphics();
        this.drawBall();

        // Score text
        this.scoreText = this.add.text(W / 2, 60, '0', {
            fontSize: '48px', fontFamily: 'Arial', color: COLORS.TEXT_LIGHT,
            fontStyle: 'bold', stroke: '#000', strokeThickness: 3,
        }).setOrigin(0.5).setDepth(10);

        // Tap hint
        this.hintText = this.add.text(W / 2, 140, 'Tap to change direction', {
            fontSize: '16px', fontFamily: 'Arial', color: '#ffffff88',
        }).setOrigin(0.5).setDepth(10);

        // Input
        this.input.on('pointerdown', () => {
            if (!this.alive) return;
            this.direction = this.direction === 0 ? 1 : 0;
            if (this.hintText) { this.hintText.destroy(); this.hintText = null; }
        });
    }

    addPlatform() {
        const TS = ZIGZAG.TILE_SIZE;
        // Iso projection: x_screen = (gridX - gridY) * TS/2, y_screen = (gridX + gridY) * TS/4
        const sx = (this.nextX - this.nextY) * (TS / 2);
        const sy = (this.nextX + this.nextY) * (TS / 4);

        const gfx = this.add.graphics();
        // Draw isometric diamond
        const hw = TS / 2;
        const hh = TS / 4;
        gfx.fillStyle(0xffffff, 0.9);
        gfx.lineStyle(1, 0xcccccc, 0.5);
        gfx.beginPath();
        gfx.moveTo(sx, sy - hh);
        gfx.lineTo(sx + hw, sy);
        gfx.lineTo(sx, sy + hh);
        gfx.lineTo(sx - hw, sy);
        gfx.closePath();
        gfx.fillPath();
        gfx.strokePath();
        this.world.add(gfx);

        this.platforms.push({ gx: this.nextX, gy: this.nextY, sx, sy, gfx });

        // Next direction is random for path generation
        if (this.platforms.length <= 1) {
            this.nextX += 1;
        } else {
            if (Math.random() < 0.5) {
                this.nextX += 1;
            } else {
                this.nextY += 1;
            }
        }
    }

    getScreenPos(gx, gy) {
        const TS = ZIGZAG.TILE_SIZE;
        return {
            x: (gx - gy) * (TS / 2),
            y: (gx + gy) * (TS / 4),
        };
    }

    drawBall() {
        this.ball.clear();
        this.ball.fillStyle(ZIGZAG.BALL_COLOR, 1);
        this.ball.fillCircle(0, 0, ZIGZAG.BALL_RADIUS);
    }

    update(time, delta) {
        if (!this.alive) return;

        const speed = ZIGZAG.BALL_SPEED * (delta / 16.67);
        this.ballProgress += speed;

        const TS = ZIGZAG.TILE_SIZE;
        const stepDist = TS / 2; // distance between platform centers in iso

        if (this.ballProgress >= stepDist) {
            this.ballProgress -= stepDist;
            this.currentIndex++;
            this.score++;
            this.scoreText.setText(`${this.score}`);

            // Check if the ball's chosen direction matches the path
            const curr = this.platforms[this.currentIndex - 1];
            const next = this.platforms[this.currentIndex];

            if (!next) {
                this.die();
                return;
            }

            // Player direction: 0 = +x, 1 = +y
            const actualDx = next.gx - curr.gx;
            const actualDy = next.gy - curr.gy;

            const wentRight = (this.direction === 0); // +x
            if (wentRight && actualDx !== 1) {
                this.die();
                return;
            }
            if (!wentRight && actualDy !== 1) {
                this.die();
                return;
            }

            // Generate more platforms ahead
            if (this.currentIndex > this.platforms.length - 30) {
                for (let i = 0; i < 20; i++) this.addPlatform();
            }
        }

        // Interpolate ball position between current and next platform
        const curr = this.platforms[this.currentIndex];
        const next = this.platforms[this.currentIndex + 1];
        if (!curr || !next) return;

        const t = this.ballProgress / (TS / 2);
        const bx = curr.sx + (next.sx - curr.sx) * t;
        const by = curr.sy + (next.sy - curr.sy) * t;

        // Position the ball
        const W = GAME.WIDTH;
        const centerOffsetX = W / 2 - bx;
        const centerOffsetY = 350 - by;

        this.world.x = centerOffsetX;
        this.world.y = centerOffsetY;

        this.ball.x = W / 2;
        this.ball.y = 350 + (by - curr.sy - (next.sy - curr.sy) * t) * 0; // simplified: ball stays at screen center
        this.ball.x = bx + centerOffsetX;
        this.ball.y = by + centerOffsetY - ZIGZAG.BALL_RADIUS - 2;
    }

    die() {
        this.alive = false;
        // Flash & transition
        this.cameras.main.flash(300, 255, 50, 50);
        this.time.delayedCall(600, () => {
            this.scene.start('GameOverScene', { score: this.score });
        });
    }
}
