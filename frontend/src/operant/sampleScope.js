import draft from './sample-scope-draft.pdf?inline'
import final from './sample-scope-final.pdf?inline'

/* A fictional agreement, so the approval flow has a document to show. */
export default {
 id:'scope-northline-3',agent:'Proposals & Pricing',client:'northline',at:Date.parse('2026-12-25T15:16:00+05:30'),
 title:'Monthly scope of work for Northline',
 task:'Approve the ₹20,000 a month scope of work for Northline Architects.',
 next:'Agreed at ₹20,000 a month. The scope of work is with Proposals & Pricing.',
 news:'requested a ₹20,000 monthly scope',
 event:'Northline agreed to a website and digital marketing for ₹20,000 a month. The monthly scope of work is waiting for your approval',
 draft,final,
 text:`Monthly scope of work for Northline Architects

Fee: ₹20,000 a month, with nothing added for GST. The website is included in the first month.

Please confirm before approving
1. Each month is paid in advance.
2. The plan renews monthly. Either side can end it with 15 days’ written notice.
3. Northline pays separately for ads, domain, hosting and paid tools.

First month
Website: finish the preview, make two rounds of changes and launch on Northline’s domain by day 10.
Setup: match the Google profile details and set up Search Console.

Every month
Google profile: new project photos and draft replies to reviews.
Search: two new or improved website pages.
Social: eight project posts on one channel.
Website: fixes while the plan runs.
Report: one results report.

Download the PDF to see the full document with both logos. Approving here doesn’t send it to Northline.`
}
