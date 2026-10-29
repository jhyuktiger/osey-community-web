# Question and Contextual Help Refinement Implementation Plan

> **For agentic workers:** Execute inline using superpowers:executing-plans, with an independent editorial pass and a fresh final review.

**Goal:** Connect everyday questions to existing explanations, improve lesson FAQ relevance, and clarify inquiry scope before composing.
**Architecture:** Extend bounded complete-question intents, curate existing sourced FAQ IDs per lesson, and place a compact translated scope hint under the existing topic selector. Reuse all current routes, components and safeguards.
**Tech Stack:** Next16.4.3, React19.3, TypeScript, CSS Modules, seven-locale static export, Chromium/WebKit.
**Spec:** The three recommendations approved by the user's “proceed” on 2026-10-29; measured baseline in test-results/next-work-triage-2026-10-29/.

## Global Constraints
- Keep the existing design, OSEY portrait, search restoration, learning state, video order, FAQ identities and source references.
- Keep numeric, negative, unknown and episode qualifiers strict; no broad fuzzy rewriting or fabricated answers.
- Keep the existing guide-only related-FAQ behavior and three-link footprint.
- Do not invent official signup/support endpoints, change source claims, add paid services, submit inquiries or recruit participants.
- Preserve inquiry drafts, context, auto subject, copy/mailto semantics, dirty guard and seven languages.
- Use the approved feature branch; leave historical untracked design audits untouched. Publishing to the existing osey.app service is already authorized by this session.
- Privacy-check final Korean copy, call the existing human-proofreader MCP, and retain authored copy and disclose incomplete review if quota fails.

## Review Focus
- Distinguish node price, subscription price, registration, activity obligations, beginner reading and videos in all language indexes.
- Reject added numbers, episode identifiers, unknown words and negative qualifiers without losing existing exact searches.
- Curated lesson questions must be sourced and match lesson membership; guide-only selection and fallback remain stable.
- Inquiry scope must follow translated topic changes and context-driven selection without overwriting a draft or focus.
- New text and existing links must wrap at320/390px, remain keyboard accessible in light/dark modes, and work in Chromium/WebKit without new external requests.

### Task1: Bounded everyday questions
**Files:** src/i18n/search-intents.ts; tests/everyday-question-search.test.ts.
**Interfaces:** Existing questionSearchTopic/searchTopicIds consumed by integrated search and FAQ filtering.
- [x] Write meaningful tests for the seven reported Korean questions, separate destinations, native translated equivalents, and strict extra qualifiers; observe RED.
- [x] Add narrow complete-question variants and existing destination IDs; observe GREEN with existing search tests.

### Task2: Lesson-specific related questions
**Files:** src/data/faq-catalog.ts; tests/related-faq-selection.test.ts.
**Interfaces:** getRelatedFaqs({guideId?,lessonId?},limit=3) retains its signature and source/association eligibility.
- [x] Test all eight editorial selections, source membership, guide-only behavior, fallback and limit; observe RED.
- [x] Add lesson-specific priorities before existing featured/catalog fallback; observe GREEN.

### Task3: Inquiry scope and release
**Files:** src/components/inquiry-composer.tsx/.module.css; six src/i18n/messages/*.json; scripts/verify-question-help-refinement.mjs.
**Interfaces:** Existing localized topic strings; existing #official-links anchor in the same support document.
- [x] Add native browser acceptance for scope by topic, draft/context preservation, keyboard return and translated links; observe RED on baseline.
- [x] Add one compact hint with an existing same-document official-link handoff; keep external-account wording separate from content questions.
- [x] Run actual final Korean MCP checks, locale coverage, unit/type/release, native PC/mobile, existing inquiry/search/learning regressions and independent review.
- [ ] Commit only approved files, push existing feature branch, verify exact-SHA Cloudflare build and passive public PC/mobile behavior.

Evidence and resumable progress: test-results/question-help-refinement-2026-10-29/.
