import { describe, expect, it } from 'vitest';
import { PITCH_DECK_META, PITCH_SLIDES } from '../../lib/pitch-deck-content';
import { API_TIERS } from '../lib/billing/constants';

describe('pitch deck content invariants', () => {
  it('defines 10 sequential slides aligned to codebase facts', () => {
    expect(PITCH_SLIDES).toHaveLength(PITCH_DECK_META.totalSlides);
    expect(PITCH_SLIDES).toHaveLength(10);

    PITCH_SLIDES.forEach((slide, idx) => {
      expect(slide.number).toBe(String(idx + 1).padStart(2, '0'));
      expect(slide.title.length).toBeGreaterThan(10);
      expect(slide.speakerNote.length).toBeGreaterThan(20);
    });

    const cover = PITCH_SLIDES[0];
    expect(cover.layout).toBe('cover');
    if (cover.layout === 'cover') {
      expect(cover.highlightScore.score).toBe(100);
    }

    const pricingSlide = PITCH_SLIDES.find((slide) => slide.layout === 'pricing-settlement');
    expect(pricingSlide).toBeDefined();
    if (pricingSlide && pricingSlide.layout === 'pricing-settlement') {
      expect(pricingSlide.tiers[0].quota).toContain('10,000');
      expect(pricingSlide.tiers[1].price).toContain(`${API_TIERS.pro.priceUsdc} USDC`);
      expect(pricingSlide.tiers[2].price).toContain(`${API_TIERS.institutional.priceUsdc} USDC`);
    }
  });
});
