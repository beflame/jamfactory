import { COLORS } from '../utils/Constants.js';

export default class BootScene extends Phaser.Scene {
    constructor() {
        super('BootScene');
    }

    preload() {
        // Progress bar
        const w = this.cameras.main.width;
        const h = this.cameras.main.height;
        const barW = 260, barH = 20;
        const barX = (w - barW) / 2, barY = h / 2;

        const bg = this.add.rectangle(w / 2, barY, barW, barH, 0x333333).setOrigin(0.5);
        const fill = this.add.rectangle(barX, barY - barH / 2, 0, barH, COLORS.PURPLE).setOrigin(0, 0);
        const loadText = this.add.text(w / 2, barY - 40, 'Loading...', {
            fontSize: '18px', color: COLORS.TEXT_LIGHT
        }).setOrigin(0.5);

        this.load.on('progress', v => { fill.width = barW * v; });
        this.load.on('complete', () => { fill.destroy(); bg.destroy(); loadText.destroy(); });

        // Hub assets
        const hubAssets = [
            'bar_bg', 'bar_fill_green', 'bar_fill_orange', 'bar_fill_yellow',
            'bg_factory_lv01', 'btn_green', 'btn_orange', 'btn_wood',
            'btn_wood_hanging', 'dot_filled', 'dot_empty',
            'icon_games', 'icon_hub', 'icon_jam', 'icon_jemchik',
            'icon_profile', 'icon_streak', 'jemchik_stage1',
            'navbar_bg', 'panel_popup', 'plank_title'
        ];
        hubAssets.forEach(key => {
            this.load.image(key, `assets/hub/${key}.png`);
        });
    }

    create() {
        this.scene.start('HubScene');
    }
}
