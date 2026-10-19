export async function revealInquirySubject(page) {
  await page.locator('#inquiry-topic:not(:disabled)').waitFor({ state: 'visible' });
  const subject = page.locator('#inquiry-subject');
  if (!await subject.isVisible()) await page.locator('#inquiry-subject-details > summary').click();
  await subject.waitFor({ state: 'visible' });
  return subject;
}
