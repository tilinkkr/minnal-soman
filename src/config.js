// The one place to change how players reach the creator. Put the Telegram username here without the @.
// While it is empty the "message the creator" button shows the invitation but stays disabled.
export const CREATOR = { telegram: '', game: 'Minnal Soman' };
export const telegramLink = () => /^[A-Za-z]\w{4,31}$/.test(CREATOR.telegram) ? 'https://t.me/' + CREATOR.telegram : null;
