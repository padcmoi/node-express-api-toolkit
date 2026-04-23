export const dateNowMs = () => Date.now();

export const dateISO = (t: number = dateNowMs()) => new Date(t).toISOString();
