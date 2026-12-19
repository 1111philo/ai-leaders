import { test, expect, settle, axeViolations } from './fixtures';

// Forms: WCAG 3.3.1 Error Identification, 3.3.2 Labels or Instructions,
// 4.1.3 Status Messages, 2.4.3 Focus Order, 1.3.5 Identify Input Purpose,
// 1.4.11 Non-text Contrast (field borders).

const INQUIRY_FORMS = [
    {
        path: '/partners',
        submit: /Get in Touch/,
        fields: [
            { id: 'company', label: /Company or Organization/, value: 'Acme', autocomplete: 'organization' },
            { id: 'name', label: /Your Name/, value: 'Ada Lovelace', autocomplete: 'name' },
            { id: 'email', label: /Work Email/, value: 'ada@example.com', autocomplete: 'email' },
            { id: 'technology', label: /What Technology/, value: 'Our analytics product.', autocomplete: null },
        ],
    },
    {
        path: '/universities',
        submit: /Submit Inquiry/,
        fields: [
            { id: 'institution', label: /Institution Name/, value: 'State University', autocomplete: 'organization' },
            { id: 'name', label: /Your Name/, value: 'Grace Hopper', autocomplete: 'name' },
            { id: 'email', label: /^Email/, value: 'grace@example.edu', autocomplete: 'email' },
            { id: 'message', label: /Tell Us About Your Interest/, value: 'We would like to partner.', autocomplete: null },
        ],
    },
];

for (const form of INQUIRY_FORMS) {
    test.describe(`${form.path} inquiry form`, () => {
        test('labels show a visible required marker and fields are required', async ({ page }) => {
            await page.goto(`${form.path}#connect`);
            await settle(page);
            for (const field of form.fields) {
                const label = page.locator(`label[for="${field.id}"]`);
                await expect(label).toContainText('(required)');
                await expect(label).toBeVisible();
                const control = page.getByLabel(field.label);
                await expect(control).toHaveAttribute('required', '');
                if (field.autocomplete) await expect(control).toHaveAttribute('autocomplete', field.autocomplete);
            }
            await expect(page.locator('#connect form')).toHaveAttribute('novalidate', '');
        });

        test('submitting with errors announces them and focuses the first invalid field', async ({ page }) => {
            await page.goto(`${form.path}#connect`);
            await settle(page);
            await page.getByLabel(form.fields[1].label).fill(form.fields[1].value);
            await page.getByRole('button', { name: form.submit }).click();

            await expect(page.getByRole('alert')).toContainText('Please fix the 3 fields marked below.');
            const first = page.locator(`#${form.fields[0].id}`);
            await expect(first).toBeFocused();
            await expect(first).toHaveAttribute('aria-invalid', 'true');
            const describedBy = await first.getAttribute('aria-describedby');
            expect(describedBy).toBe(`${form.fields[0].id}-error`);
            await expect(page.locator(`#${describedBy}`)).toBeVisible();
            expect(await axeViolations(page, '#connect')).toEqual([]);
        });

        test('the error summary goes away once every marked field is fixed', async ({ page }) => {
            await page.goto(`${form.path}#connect`);
            await settle(page);
            await page.getByRole('button', { name: form.submit }).click();
            await expect(page.getByText(/Please fix the \d+ fields marked below/)).toBeVisible();
            for (const field of form.fields.slice(0, -1)) await page.getByLabel(field.label).fill(field.value);
            await expect(page.getByText(/Please fix the/)).toBeVisible(); // one field still marked
            const last = form.fields[form.fields.length - 1];
            await page.getByLabel(last.label).fill(last.value);
            await expect(page.getByText(/Please fix the/)).toHaveCount(0);
            await expect(page.locator('#connect [aria-invalid="true"]')).toHaveCount(0);
        });

        test('the error summary counts the fields still marked, and editing alone does not clear one', async ({ page }) => {
            await page.goto(`${form.path}#connect`);
            await settle(page);
            await page.getByRole('button', { name: form.submit }).click();
            const summary = page.getByRole('alert');
            await expect(summary).toHaveText('Please fix the 4 fields marked below.');
            await page.getByLabel(form.fields[0].label).fill(form.fields[0].value);
            await expect(summary).toHaveText('Please fix the 3 fields marked below.');
            // Still not an email address: the field stays marked, with the reason.
            const email = page.locator('#email');
            await email.fill('bad');
            await expect(email).toHaveAttribute('aria-invalid', 'true');
            await expect(page.locator('#email-error')).toContainText('valid email address');
            await expect(summary).toHaveText('Please fix the 3 fields marked below.');
            await email.fill('ok@example.com');
            await expect(email).not.toHaveAttribute('aria-invalid', /.*/);
            await expect(summary).toHaveText('Please fix the 2 fields marked below.');
        });

        test('an invalid email is explained', async ({ page }) => {
            await page.goto(`${form.path}#connect`);
            await settle(page);
            for (const field of form.fields) await page.getByLabel(field.label).fill(field.id === 'email' ? 'not-an-email' : field.value);
            await page.getByRole('button', { name: form.submit }).click();
            await expect(page.locator('#email')).toBeFocused();
            await expect(page.locator('#email-error')).toContainText('valid email address');
        });

        test('a successful submission moves focus to the confirmation', async ({ page }) => {
            await page.goto(`${form.path}#connect`);
            await settle(page);
            for (const field of form.fields) await page.getByLabel(field.label).fill(field.value);
            await page.getByRole('button', { name: form.submit }).click();
            const thanks = page.getByRole('heading', { name: /Thanks — We'll Be in Touch/ });
            await expect(thanks).toBeFocused();
            expect(await axeViolations(page, '#connect')).toEqual([]);
        });
    });
}

test.describe('home waitlist form', () => {
    test('validation errors are announced and focus the first invalid field', async ({ page }) => {
        await page.goto('/#apply');
        await settle(page);
        await page.getByRole('button', { name: 'Register', exact: true }).click();
        await expect(page.getByRole('alert')).toContainText('Please fix the');
        await expect(page.locator('#waitlist-name')).toBeFocused();
        await expect(page.locator('#waitlist-name')).toHaveAttribute('aria-describedby', 'waitlist-name-error');
    });

    test('the error summary goes away once every marked field is fixed', async ({ page }) => {
        await page.goto('/#apply');
        await settle(page);
        await page.getByRole('button', { name: 'Register', exact: true }).click();
        await expect(page.getByText(/Please fix the/)).toBeVisible();
        await page.locator('#waitlist-name').fill('Ada Lovelace');
        await page.locator('#waitlist-email').fill('ada@example.com');
        await page.locator('#waitlist-group').selectOption({ index: 1 });
        await page.locator('#waitlist-phone').fill('(312) 555-0123');
        await page.locator('#waitlist-status').selectOption('Graduate');
        await expect(page.locator('#apply [aria-invalid="true"]')).toHaveCount(0);
        await expect(page.getByText(/Please fix the/)).toHaveCount(0);
    });

    test('a marked field stays marked until its value is valid, and the count follows', async ({ page }) => {
        await page.goto('/#apply');
        await settle(page);
        await page.locator('#waitlist-name').fill('Ada Lovelace');
        await page.locator('#waitlist-email').fill('bad');
        await page.getByRole('button', { name: 'Register', exact: true }).click();
        const summary = page.getByRole('alert');
        const marked = await page.locator('#apply [aria-invalid="true"]').count();
        expect(marked).toBeGreaterThan(1);
        await expect(summary).toHaveText(`Please fix the ${marked} fields marked below.`);
        const email = page.locator('#waitlist-email');
        await email.fill('bad2');
        await expect(email).toHaveAttribute('aria-invalid', 'true');
        await expect(page.locator('#waitlist-email-error')).toContainText('valid email address');
        await expect(summary).toHaveText(`Please fix the ${marked} fields marked below.`);
        await email.fill('ada@example.com');
        await expect(email).not.toHaveAttribute('aria-invalid', /.*/);
        const left = marked - 1;
        await expect(summary).toHaveText(left === 1 ? 'Please fix the field marked below.' : `Please fix the ${left} fields marked below.`);
    });

    test('inputs identify their purpose with autocomplete', async ({ page }) => {
        await page.goto('/#apply');
        await settle(page);
        const expected: Record<string, string> = {
            'waitlist-name': 'name',
            'waitlist-email': 'email',
            'waitlist-portfolio': 'url',
            'waitlist-linkedin': 'url',
            'waitlist-github': 'url',
            'waitlist-employer': 'organization',
            'waitlist-job_title': 'organization-title',
            'waitlist-phone': 'tel',
        };
        for (const [id, token] of Object.entries(expected)) {
            await expect(page.locator(`#${id}`)).toHaveAttribute('autocomplete', token);
        }
    });

    test('a successful registration moves focus to the confirmation', async ({ page }) => {
        await page.goto('/#apply');
        await settle(page);
        await page.locator('#waitlist-name').fill('Ada Lovelace');
        await page.locator('#waitlist-email').fill('ada@example.com');
        await page.locator('#waitlist-group').selectOption({ index: 1 });
        await page.locator('#waitlist-phone').fill('(312) 555-0123');
        await page.locator('#waitlist-status').selectOption('Graduate');
        await page.getByRole('button', { name: 'Register', exact: true }).click();
        const done = page.getByText(/You're on the Cohort 2 Waitlist/);
        await expect(done).toBeFocused();
    });

    test.describe('when the server rejects the registration', () => {
        test.use({ stubOptions: { waitlistPostError: 'That email is already on the list.' } });
        test('the error is announced and focus stays on the form', async ({ page }) => {
            await page.goto('/#apply');
            await settle(page);
            await page.locator('#waitlist-name').fill('Ada Lovelace');
            await page.locator('#waitlist-email').fill('ada@example.com');
            await page.locator('#waitlist-group').selectOption({ index: 1 });
            await page.locator('#waitlist-phone').fill('(312) 555-0123');
            await page.locator('#waitlist-status').selectOption('Graduate');
            const button = page.getByRole('button', { name: 'Register', exact: true });
            await button.click();
            await expect(page.getByRole('alert')).toContainText('That email is already on the list.');
            await expect(button).toBeFocused();
        });
    });

    for (const state of [
        { name: 'closed', opts: { waitlistOpen: false }, text: /Registration is closed/ },
        { name: 'unavailable', opts: { waitlistUnavailable: true }, text: /Registration couldn't load/ },
    ]) {
        test.describe(`when registration is ${state.name}`, () => {
            test.use({ stubOptions: state.opts });
            test('the message is shown and passes axe', async ({ page }) => {
                await page.goto('/#apply');
                await settle(page);
                await expect(page.getByText(state.text)).toBeVisible();
                expect(await axeViolations(page, '#apply')).toEqual([]);
            });
        });
    }
});

test.describe('lesson assessment', () => {
    test('works with inline messages instead of browser pop-ups', async ({ page }) => {
        await page.goto('/lessons/0.1-professional-communication-typing-clarity');
        await settle(page);
        const assess = page.getByRole('button', { name: 'Assess My Work' });
        await assess.click();
        const work = page.getByLabel('Your work');
        await expect(work).toBeFocused();
        await expect(page.locator('#assessment-submission-error')).toBeVisible();

        await work.fill('Hi team, I am excited to join.');
        await assess.click();
        await expect(page.getByRole('status').filter({ hasText: 'Passed' })).toBeVisible();

        const submit = page.getByRole('button', { name: 'Submit to Record' });
        await submit.click();
        const email = page.getByLabel(/Email address/);
        await expect(email).toBeFocused();
        await expect(email).toHaveAttribute('aria-describedby', 'assessment-email-error');

        await email.fill('ada@example.com');
        await submit.click();
        await expect(page.getByRole('heading', { name: 'Lesson Completed!' })).toBeFocused();
    });

    test('the AI tutor conversation is a labelled log', async ({ page }) => {
        await page.goto('/lessons/0.1-professional-communication-typing-clarity');
        await settle(page);
        const log = page.getByRole('log', { name: 'Conversation with AI tutor' });
        await expect(log).toBeVisible();
        await page.getByLabel('Ask the AI tutor a question').fill('What is BLUF?');
        await page.getByLabel('Ask the AI tutor a question').press('Enter');
        await expect(log).toContainText('mock response');
        // Tutor replies are rendered as markdown, not read out as raw symbols.
        await expect(log.locator('strong', { hasText: /^mock$/ })).toHaveCount(1);
        await expect(log).not.toContainText('**');
        await expect(log).not.toContainText('##');
        // A heading in a reply must not enter the page outline (WCAG 1.3.1).
        await expect(log.locator('h1, h2, h3, h4, h5, h6')).toHaveCount(0);
        await expect(log.locator('strong', { hasText: 'Mock reply' })).toHaveCount(1);
        // Inline code is shown without decorative backticks, which would be read.
        const code = log.locator('code', { hasText: 'VITE_DISABLE_GEMINI' });
        const marks = await code.evaluate((el) => [getComputedStyle(el, '::before').content, getComputedStyle(el, '::after').content]);
        for (const m of marks) expect(m === 'none' || m === 'normal' || m === '""').toBe(true);
        // Focus stays in the question field, ready for the next question.
        await expect(page.getByLabel('Ask the AI tutor a question')).toBeFocused();
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
    });
});

test('orientation quiz errors are tied to the control they describe', async ({ page }) => {
    await page.goto('/orientation/');
    await page.waitForLoadState('networkidle');
    const name = page.locator('#pname');
    const agree = page.locator('#agree');
    // Reveal the quiz stop, then submit with only a name filled in.
    await page.evaluate(() => document.getElementById('quiz')?.closest('[hidden]')?.removeAttribute('hidden'));
    await name.fill('Pat Lee');
    await page.locator('#quiz [type="submit"], #quiz button:not([type="button"])').first().click();
    await expect(agree).toBeFocused();
    await expect(agree).toHaveAttribute('aria-invalid', 'true');
    await expect(agree).toHaveAttribute('aria-describedby', 'qerr');
    await expect(name).not.toHaveAttribute('aria-invalid', /.*/);
    await expect(name).not.toHaveAttribute('aria-describedby', /.*/);
});

test('orientation channel copy fallback really selects the channel name it announces', async ({ page }) => {
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) } });
    });
    await page.goto('/orientation/');
    await page.waitForLoadState('networkidle');
    const chan = page.locator('.chan').first();
    const name = await chan.getAttribute('data-chan');
    // Show the stop that holds the channel buttons, as a user would see it.
    await chan.evaluate((el) => el.closest('[hidden]')?.removeAttribute('hidden'));
    await chan.click();
    await expect.poll(() => page.evaluate(() => getSelection()?.toString())).toBe(name);
    await expect(page.locator('#srStatus')).toContainText('is selected');
    // The selection lasts until the person moves on, not just a few seconds.
    await page.waitForTimeout(5000);
    expect(await page.evaluate(() => getSelection()?.toString())).toBe(name);
    await expect(chan).toBeFocused();
});

test('orientation copy buttons always show text that is part of their name', async ({ page }) => {
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.resolve() } });
    });
    await page.goto('/orientation/');
    await page.waitForLoadState('networkidle');
    const chan = page.locator('.chan').first();
    const name = (await chan.getAttribute('data-chan'))!;
    await chan.evaluate((el) => el.closest('[hidden]')?.removeAttribute('hidden'));
    const shownInName = () => chan.evaluate((el) =>
        (el.getAttribute('aria-label') ?? '').toLowerCase().includes((el.textContent ?? '').trim().toLowerCase()));
    // Two quick presses used to leave the button stuck on "Copied" (WCAG 2.5.3).
    await chan.click();
    expect(await shownInName()).toBe(true);
    await chan.click();
    expect(await shownInName()).toBe(true);
    await expect(chan).toHaveText(name, { timeout: 4000 });
    await expect(chan).toHaveAttribute('aria-label', `Copy channel name ${name}`);
    const email = page.locator('#copyEmail');
    await email.evaluate((el) => el.closest('[hidden]')?.removeAttribute('hidden'));
    await email.click();
    await expect(email).toHaveText('Copied');
    expect(await email.evaluate((el) => (el.getAttribute('aria-label') ?? '').includes('Copied'))).toBe(true);
    await expect(email).toHaveText('Copy address', { timeout: 4000 });
});

test('the orientation quiz fits its card at 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/orientation/');
    await page.waitForLoadState('networkidle');
    await page.locator('.steps button').last().click(); // the quiz stop
    await expect(page.locator('#quiz')).toBeVisible();
    // A wider font (e.g. a fallback when the web font doesn't load) widens the
    // name field's intrinsic size; the card must still contain it.
    await page.addStyleTag({ content: '#pname { font-size: 24px !important; }' });
    const box = await page.evaluate(() => {
        const card = document.getElementById('quiz')!.closest('.panel')!.getBoundingClientRect();
        const items = Array.from(document.querySelectorAll('#quiz, #pname, #quiz fieldset')).map((e) => e.getBoundingClientRect());
        return { cardRight: card.right, maxRight: Math.max(...items.map((r) => r.right)) };
    });
    expect(box.cardRight).toBeGreaterThan(0);
    expect(box.maxRight).toBeLessThanOrEqual(box.cardRight);
});

test('retaking the orientation quiz keeps the name already entered', async ({ page }) => {
    await page.goto('/orientation/');
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.getElementById('quiz')?.closest('[hidden]')?.removeAttribute('hidden'));
    await page.locator('#pname').fill('Pat Lee');
    await page.locator('#agree').check();
    const groups = await page.locator('#quiz fieldset').count();
    for (let i = 0; i < groups; i++) await page.locator('#quiz fieldset').nth(i).locator('input[type="radio"]').first().check();
    await page.locator('#quiz [type="submit"], #quiz button:not([type="button"])').first().click();
    await page.evaluate(() => document.getElementById('retake')?.closest('[hidden]')?.removeAttribute('hidden'));
    await page.locator('#retake').evaluate((el) => (el as HTMLButtonElement).click());
    await expect(page.locator('#pname')).toHaveValue('Pat Lee');
});
