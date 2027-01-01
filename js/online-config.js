/* قفزة — shared leaderboard endpoint (auto-filled by the "Publish Qafza" workflow on first deploy).
 * Leave url empty to keep the game fully local/offline. Contract: GET url -> {board:[...]},
 * PUT url (X-Bin-Key) -> stored. See docs/LEADERBOARD.md. */
window.QOnlineConfig = {
  enabled: true,
  provider: 'jsonstorage',
  url: 'https://jsonstorage.com/d5yywRMimczcSC',
  key: 'WmEfodMIrIbRHXhJPLZG5DTOqwWdORm9'
};
