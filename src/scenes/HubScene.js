import { COLORS, GAME } from '../utils/Constants.js';
import gameManager from '../managers/GameManager.js';

export default class HubScene extends Phaser.Scene {
    constructor() {
        super('HubScene');
    }

    create() {
        const W = 390;
        const H = 844;
        const gm = gameManager;

        // ══ СЛОЙ 1 — ФОН (depth 0) ══
        const bg = this.add.image(W / 2, H / 2, 'bg_factory_lv01');
        bg.setScale(Math.max(W / bg.width, H / bg.height));
        bg.setDepth(0);

        // ══ СЛОЙ 2 — ВЕРХНЯЯ ПАНЕЛЬ (depth 10) ══

        // Streak
        this.add.image(40, 22, 'icon_streak').setDisplaySize(28, 28).setDepth(10);
        this.add.text(62, 22, `${gm.streak}`, {
            fontSize: '16px', fontFamily: 'Arial', color: '#ffffff',
            fontStyle: 'bold',
            shadow: { offsetX: 1, offsetY: 1, color: '#000000', blur: 2, fill: true },
        }).setOrigin(0, 0.5).setDepth(10);

        // Jam
        this.add.image(350, 22, 'icon_jam').setDisplaySize(28, 28).setDepth(10);
        this.add.text(330, 22, `${gm.jam}`, {
            fontSize: '16px', fontFamily: 'Arial', color: '#ffffff',
            fontStyle: 'bold',
            shadow: { offsetX: 1, offsetY: 1, color: '#000000', blur: 2, fill: true },
        }).setOrigin(1, 0.5).setDepth(10);

        // Plank title
        const plank = this.add.image(195, 75, 'plank_title').setDepth(10);
        plank.setDisplaySize(310, 310 * (plank.height / plank.width));

        this.add.text(195, 75, `Level ${gm.level} – Бабушкина кухня`, {
            fontSize: '14px', fontFamily: 'Arial', color: '#4a2000', fontStyle: 'bold',
        }).setOrigin(0.5).setDepth(10);

        // Hanging button
        const hang = this.add.image(195, 130, 'btn_wood_hanging').setDepth(10);
        hang.setDisplaySize(160, 160 * (hang.height / hang.width));

        this.add.text(195, 130, 'Droplet', {
            fontSize: '16px', fontFamily: 'Arial', color: '#4a2000', fontStyle: 'bold',
        }).setOrigin(0.5).setDepth(10);

        // ══ СЛОЙ 3 — ДЖЕМЧИК (depth 5) ══
        const jem = this.add.image(195, 310, 'jemchik_stage1').setDepth(5);
        jem.setScale(200 / jem.height);

        jem.setInteractive({ useHandCursor: true });
        jem.on('pointerdown', () => {
            this.tweens.add({
                targets: jem, y: jem.y - 20,
                duration: 150, yoyo: true, ease: 'Quad.easeOut',
            });
        });

        // ══ СЛОЙ 4 — БАРЫ (depth 10) ══
        const bars = [
            { y: 440, label: 'Satiety', fill: 'bar_fill_orange', value: gm.bars.satiety },
            { y: 490, label: 'Joy',     fill: 'bar_fill_yellow', value: gm.bars.joy },
            { y: 540, label: 'Energy',  fill: 'bar_fill_green',  value: gm.bars.energy },
        ];

        bars.forEach(b => {
            // Label
            this.add.text(80, b.y, b.label, {
                fontSize: '14px', fontFamily: 'Arial', color: '#5d3a1a', fontStyle: 'bold',
            }).setOrigin(1, 0.5).setDepth(10);

            // Bar bg
            this.add.image(220, b.y, 'bar_bg')
                .setDisplaySize(220, 32).setDepth(10);

            // Bar fill: left edge = 220 - 110 + 6 = 116
            const fillImg = this.add.image(116, b.y, b.fill)
                .setOrigin(0, 0.5)
                .setDisplaySize(208, 24)
                .setDepth(11);
            const texW = fillImg.texture.source[0].width;
            const texH = fillImg.texture.source[0].height;
            fillImg.setCrop(0, 0, texW * b.value, texH);
        });

        // ══ СЛОЙ 5 — КНОПКИ (depth 10) ══

        // Upgrade
        this.add.image(130, 610, 'btn_orange')
            .setDisplaySize(155, 50).setDepth(10)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => {
                if (gm.tryUpgrade()) this.scene.restart();
                else this.cameras.main.shake(100, 0.005);
            });
        this.add.text(130, 610, `Upgrade: ${gm.upgradeCost}`, {
            fontSize: '15px', fontFamily: 'Arial', color: '#ffffff',
            fontStyle: 'bold', stroke: '#4a2000', strokeThickness: 3,
        }).setOrigin(0.5).setDepth(11);

        // Play
        this.add.image(280, 610, 'btn_green')
            .setDisplaySize(155, 50).setDepth(10)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => this.scene.start('ZigZagScene'));
        this.add.text(280, 610, 'Play', {
            fontSize: '18px', fontFamily: 'Arial', color: '#ffffff',
            fontStyle: 'bold', stroke: '#1b5e20', strokeThickness: 3,
        }).setOrigin(0.5).setDepth(11);

        // ══ СЛОЙ 6 — НАВБАР (depth 15) ══
        this.add.image(195, 810, 'navbar_bg')
            .setDisplaySize(390, 68).setDepth(15);

        const nav = [
            { key: 'icon_hub',      label: 'Hub',      x: 58,  active: true },
            { key: 'icon_games',    label: 'Games',    x: 156, active: false },
            { key: 'icon_jemchik',  label: 'Jemchik',  x: 254, active: false },
            { key: 'icon_profile',  label: 'Profile',  x: 351, active: false },
        ];

        nav.forEach(n => {
            this.add.image(n.x, 800, n.key)
                .setDisplaySize(32, 32)
                .setAlpha(n.active ? 1 : 0.5)
                .setDepth(15);
            this.add.text(n.x, 825, n.label, {
                fontSize: '10px', fontFamily: 'Arial', color: '#5d3a1a',
            }).setOrigin(0.5).setDepth(15);
        });
    }
}
