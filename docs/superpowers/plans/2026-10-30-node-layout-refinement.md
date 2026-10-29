# Node Layout Refinement Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans for this approved, narrow implementation.

**Goal:** Reach the node selection and comparison sooner while keeping important policy facts visible.

**Architecture:** Add an opt-in folded-source presentation to the existing policy comparison. Use native details for the node page's reference and vocabulary block. Leave NodesPanel, other policy surfaces, source facts and shared styles intact.

**Tech Stack:** Existing Next16.4.3, React, CSS Modules and static localization compiler. No dependencies.

**Spec:** User approved item4 from the preceding recommendation, including preserving critical policy context and folding long explanatory/source material. User explicitly disabled MCP content proofreading until requested again.

## Global Constraints
- Keep both benefit rows,25% to20%, new-node scope and2026.11.01 visible.
- Preserve the non-cash-rate qualification, unchanged-benefits statement and all original-source details.
- Preserve seven languages, brand/photo assets, search/learning state, query restoration and anchor focus.
- Shared guide policy rendering remains unchanged by default.
- Do not call human-proofreader or another MCP content-review service.

## Review Focus
- Long Spanish/Indonesian/Vietnamese labels at320/390 and enlarged text must wrap.
- Closed disclosures must not hide key rates/scope or leave orphaned ARIA references.
- No-JavaScript users must open the original source and vocabulary.
- Native selection/history and repeated hash navigation retain their behavior.
- Guide policy surfaces must keep their source visible by default.

## Task1: Fold supporting context, preserve the comparison
- [x] Capture the actual static baseline and observe missing reference disclosure/visible source metadata before changes.
- [x] Add `foldSource` to NodePolicyComparison and NodePolicyNotice, defaultfalse, with seven localized disclosure labels.
- [x] Opt in only on /nodes and place the existing TermHelp/SourceNote in `#node-reference-details` with summary `#node-reference-summary`.
- [x] Apply scoped compact spacing, readable rate labels and native summary focus/expanded states.
- [x] Verify both browser engines, seven languages, narrow/desktop/dark/no-JS layouts and selection/history/source access.
- [x] Run the release checks and independent review; fix material findings.
- [ ] Commit/push through the existing branch and verify exact-SHA deployment/public geometry without production API mutations.
