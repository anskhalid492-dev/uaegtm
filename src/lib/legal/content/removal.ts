// Data Removal (C-138). The request form renders inside the first section (see pages.ts `form`).
export const REMOVAL = `
## Request Data Removal

If your information appears in UAEGTM and you want it removed or corrected, tell us here. The form below sends your request straight to our privacy team. You can also write to [{{contact}}](mailto:{{contact}}).

Removing a person from UAEGTM is different from closing a customer account. If you are a customer and want to close your own account or workspace, choose that option in the form or see [Account and workspace deletion](#who-can-submit-a-request) below.

## What Information Can Be Removed?

You can ask us to:

- **remove your personal information:** your name, job title and other details linked to you;
- **remove your professional contact details:** a work email address or a direct phone number, while keeping your company's general record;
- **correct a business record:** for example, the wrong category, an old address or a business that has closed;
- **delete your account:** the account you use to sign in to UAEGTM;
- **delete workspace information:** the lists, searches and activity held in a workspace you own;
- **stop marketing emails:** we don't currently send marketing emails, but if you receive one from us, tell us and we will stop;
- **disconnect an application:** remove the access of Google Sheets, Slack or an AI assistant connected to your workspace.

## Who Can Submit a Request?

**People in the database.** If your information is in UAEGTM, you can ask us to remove or correct it, whether or not you are a customer. Someone you authorise can also ask on your behalf. We will then ask for proof that they are authorised.

**Customers.** A workspace owner can delete a workspace in the application, under Settings. This closes the workspace to every member straight away. To have its contents erased, or to delete your account itself, send us a request.

**Members.** A member can leave a workspace at any time. Information a member added to a shared list stays with the workspace, because it belongs to the customer.

**Businesses.** An owner or manager of a business can ask us to correct its listing or remove it.

## How the Process Works

1. You send a request using the form on this page or by email.
2. We confirm the request is genuine. Usually we reply to the email address you gave and ask you to confirm.
3. We find the records the request covers.
4. We remove or correct them, and add the person to our removal list so the records can't come back.
5. We tell you what we did.

## Verification and Identity Confirmation

We verify requests before acting on them, to stop one person removing or changing another person's information. Usually we reply to the email address in your request and ask you to confirm. If the request concerns a phone number or a record that isn't linked to that address, we may ask for one more detail that shows the information is yours. We never ask for a copy of a passport or an Emirates ID to process a removal.

## What Happens After a Request?

When we remove a person, their details are taken out of search results, profiles, reveals and exports for every customer. We also record a keyed hash of their email address or phone number on our removal list. When we receive new data in the future, we check it against that list, so the person stays removed. The hash lets us recognise the details without keeping them in readable form.

If a customer had already exported your details before your request, that copy is held by the customer. We can't delete files on a customer's own systems. Our [Terms of Service](/terms) require customers to respect removal requests and the privacy laws that apply to them.

## Processing Time

We aim to complete requests within 30 days of confirming them. If a request needs more time, we will tell you why and when to expect an answer.

## Information That May Need to Be Retained

Sometimes we must keep some information after a request:

- the hashed entry on our removal list, so the person stays removed;
- a short record of the request and what we did, without your contact details, so we can show that we handled it;
- payment and invoice records that accounting and tax law require us to keep;
- information we need to deal with a legal claim or to prevent fraud.

We keep this information only for those purposes.

## Backups and Third-Party Providers

Our backups are replaced on a rolling schedule, so removed information disappears from them over time. Our removal list is kept separately from the backups and applied again after any restore, so a restore can't bring a removed person back.

Our providers process information only on our instructions. When we remove information from UAEGTM, it is removed from the systems those providers run for us. If a customer connected an application such as Google Sheets and exported your details into it, that copy is controlled by the customer.

## Contact Our Privacy Team

For anything this page doesn't cover, write to [{{contact}}](mailto:{{contact}}). Our [Privacy Policy](/privacy-policy) explains how we handle information in general.
`;
