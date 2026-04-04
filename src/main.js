import BootScene from './scenes/BootScene.js';
import HubScene from './scenes/HubScene.js';
import ZigZagScene from './scenes/ZigZagScene.js';
import GameOverScene from './scenes/GameOverScene.js';
import { GAME, COLORS } from './utils/Constants.js';

const config = {
    type: Phaser.AUTO,
    width: GAME.WIDTH,
    height: GAME.HEIGHT,
    parent: 'game-container',
    backgroundColor: COLORS.BG,
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [BootScene, HubScene, ZigZagScene, GameOverScene],
};

const game = new Phaser.Game(config);
