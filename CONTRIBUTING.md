# Contributing

Thanks for improving the handbook. Content accuracy and safe copy/paste behavior matter more than adding volume.

## Article contribution

- Use `src/content/articles/_template.md`.
- State exact distro/version and shell where command behavior differs.
- Prefer official primary sources and include a verify step.
- Explain command side effects, required privilege and rollback.
- Keep secrets and real infrastructure identifiers out of examples.
- Use raw HTML-free Markdown; the build rejects raw HTML and unsafe URL schemes.

## Tool contribution

- Keep generator logic deterministic and client-side.
- Validate input against the target format and reject newline/control characters.
- Do not execute output or send field values to a server.
- Add a representative sample and update tool guidance/security docs.
- Include copy failure feedback and accessible labels.

## Before submitting

```bash
npm ci
npm run validate:content
npm run check
npm run build
```

Describe the distro/browser tested and any remaining assumptions in the change.
