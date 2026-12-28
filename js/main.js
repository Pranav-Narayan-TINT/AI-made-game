/**
 * Microverse — Entry bootstrap wiring DOM elements, UI buttons, and resize events.
 */
(function () {
  "use strict";

  function byId(id) {
    return document.getElementById(id);
  }

  function boot() {
    const canvas = byId("gameCanvas");
    if (!canvas) return;

    const ui = {
      hud: byId("hud"),
      hudBottom: byId("hudBottom"),
      hudHpText: byId("hudHpText"),
      hudHpBar: byId("hudHpBar"),
      hudDashChip: byId("hudDashChip"),
      hudDashBar: byId("hudDashBar"),
      hudEmpChip: byId("hudEmpChip"),
      hudEmpBar: byId("hudEmpBar"),
      hudSectorLabel: byId("hudSectorLabel"),
      hudCellsText: byId("hudCellsText"),
      hudTimeText: byId("hudTimeText"),
      hudObjectiveText: byId("hudObjectiveText"),
      nodeCyan: byId("nodeCyan"),
      nodeGreen: byId("nodeGreen"),
      nodePurple: byId("nodePurple"),
      muteIcon: byId("muteIcon"),
      eventBanner: byId("eventBanner"),

      startScreen: byId("startScreen"),
      pauseScreen: byId("pauseScreen"),
      gameOverScreen: byId("gameOverScreen"),
      victoryScreen: byId("victoryScreen"),

      pauseCells: byId("pauseCells"),
      pauseOverrides: byId("pauseOverrides"),
      pauseHp: byId("pauseHp"),
      pauseTime: byId("pauseTime"),

      overCells: byId("overCells"),
      overOverrides: byId("overOverrides"),
      overTime: byId("overTime"),
      overSector: byId("overSector"),

      winCells: byId("winCells"),
      winTime: byId("winTime"),
      winDamage: byId("winDamage"),
      winBestTime: byId("winBestTime"),
      victoryRank: byId("victoryRank"),
    };

    const game = new window.MV.MicroverseGame(canvas, ui);
    window.MICROVERSE_GAME = game; // Helpful for inspection/debugging

    // UI button handlers
    byId("btnStart").addEventListener("click", () => game.startGame());
    byId("btnPause").addEventListener("click", () => game.togglePause());
    byId("btnMute").addEventListener("click", () => game.toggleMute());
    byId("btnResume").addEventListener("click", () => game.togglePause());
    byId("btnRestartFromPause").addEventListener("click", () => game.startGame());
    byId("btnTitleFromPause").addEventListener("click", () => game.returnToTitle());
    byId("btnRetry").addEventListener("click", () => game.startGame());
    byId("btnTitleFromOver").addEventListener("click", () => game.returnToTitle());
    byId("btnPlayAgain").addEventListener("click", () => game.startGame());
    byId("btnTitleFromWin").addEventListener("click", () => game.returnToTitle());

    window.addEventListener("resize", () => game.handleResize());
    game.startLoop();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
