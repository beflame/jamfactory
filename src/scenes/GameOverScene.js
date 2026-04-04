import { COLORS, GAME } from '../utils/Constants.js';
import gameManager from '../managers/GameManager.js';

export default class GameOverScene extends Phaser.Scene {
    constructor() {
        super('GameOverScene');
    }

    init(data) {
        this.finalScore = data.score || 0;
    }

    create() {
        const W = GAME.WIDTH;
        const H = GAME.HEIGHT;
        const gm = gameManager;

        gm.updateBest(this.finalScore);
        gm.addJam(this.finalScore);

        // Background
        this.add.rectangle(W / 2, H / 2, W, H, COLORS.BG);

        // Panel
        const panel = this.add.image(W / 2, H / 2 - 40, 'panel_popup');
        const panelScale = (W * 0.8) / panel.width;
        panel.setScale(panelScale);

        // Game Over text
        this.add.text(W / 2, H / 2 - 140, 'Game Over', {
            fontSize: '32px', fontFamily: 'Arial', color: COLORS.TEXT_LIGHT,
            fontStyle: 'bold', stroke: '#000', strokeThickness: 3,
        }).setOrigin(0.5);

        // Score
        this.add.text(W / 2, H / 2 - 80, `Score: ${this.finalScore}`, {
            fontSize: '26px', fontFamily: 'Arial', color: COLORS.TEXT_GOLD,
            fontStyle: 'bold',
        }).setOrigin(0.5);

        // Best
        this.add.text(W / 2, H / 2 - 45, `Best: ${gm.bestScore}`, {
            fontSize: '18px', fontFamily: 'Arial', color: '#aaaaaa',
        }).setOrigin(0.5);

        // Jam earned — icon + text in a row
        const jamIconSize = 30;
        const earnText = `Получено ${this.finalScore} джема`;
        const earnTxt = this.add.text(W / 2 + jamIconSize / 2 + 4, H / 2, earnText, {
            fontSize: '16px', fontFamily: 'Arial', color: COLORS.TEXT_LIGHT,
        }).setOrigin(0.5);

        this.add.image(earnTxt.x - earnTxt.width / 2 - jamIconSize / 2 - 6, H / 2, 'icon_jam')
            .setDisplaySize(jamIconSize, jamIconSize);

        // Back to hub button
        const btnW = W * 0.5;
        const btnH = 50;
        const btn = this.add.image(W / 2, H / 2 + 80, 'btn_green')
            .setDisplaySize(btnW, btnH)
            .setInteractive({ useHandCursor: true });

        this.add.text(W / 2, H / 2 + 80, 'В хаб', {
            fontSize: '18px', fontFamily: 'Arial', color: COLORS.TEXT_LIGHT,
            fontStyle: 'bold', stroke: '#000', strokeThickness: 2,
        }).setOrigin(0.5);

        btn.on('pointerdown', () => {
            this.scene.start('HubScene');
        });
    }
}
