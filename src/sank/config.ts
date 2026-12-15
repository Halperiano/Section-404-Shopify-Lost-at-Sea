
export interface LostAtSeaConfig {
  eyeText: string;
  titleText: string;
  descriptionText: string;
  ctaText: string;
  backgroundColor: string;
  eyeColor: string;
  titleColor: string;
  descriptionColor: string;
  ctaBackgroundColor: string;
  ctaTextColor: string;
}

declare global {
  interface Window {
    LOST_AT_SEA_CONFIG?: Partial<LostAtSeaConfig>;
  }
}

export const config: LostAtSeaConfig = {
  eyeText: 'OOPS · 404',
  titleText: 'Lost at Sea',
  descriptionText: 'The page drifted away. Give it a shake\nand bring it back to shore.',
  ctaText: 'Take me home',
  backgroundColor: '#101416',
  eyeColor: '#6fe6d6',
  titleColor: '#f4f5f6',
  descriptionColor: '#e4e9ec',
  ctaBackgroundColor: '#f1f2f4',
  ctaTextColor: '#121314',
  ...window.LOST_AT_SEA_CONFIG,
};
