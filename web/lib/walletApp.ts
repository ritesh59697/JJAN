// A phone browser has no wallet in it, so the site has to be opened inside a wallet app.
export const WALLET_APP = {
  name: process.env.NEXT_PUBLIC_WALLET_APP_NAME ?? "MetaMask",
  // The site's address without https:// goes after this.
  link: process.env.NEXT_PUBLIC_WALLET_APP_LINK ?? "https://link.metamask.io/dapp/",
};

/** Opens this page in the wallet app. Never add the part after #: on an invite it holds
 *  the link's secret key, and this address goes through the wallet company's website. */
export const walletAppUrl = () => `${WALLET_APP.link}${window.location.host}${window.location.pathname}`;

export const isPhone = () => window.matchMedia("(pointer: coarse)").matches;
