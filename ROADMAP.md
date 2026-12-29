<img src="public/logo.svg" width="185" alt="Litavello">

# Roadmap

[Русский](ROADMAP.ru.md) · [Discussions](https://github.com/npawcompany/litavello/discussions) · [Issues](https://github.com/npawcompany/litavello/issues)

## Shipped in 0.15.0

[Release notes](https://github.com/npawcompany/litavello/releases/tag/v0.15.0) cover invitations, individual permissions and tokens, unsaved edits and estimated reading time.

## Now · First-run feedback

- Reproduce a clean install from the README. A reviewer should fetch a published story from the site backend without browser access to the console.
- Check the sandbox on a narrow screen and with a keyboard. Verify that a visitor can find the editor, save a draft and restore the sample.
- Collect the first point where instructions diverge from results. Open one reproducible issue per confirmed gap.

## Next · Candidates

- Document connection diagnostics with fictional examples for denied access, missing articles and empty feeds. Output must omit keys.
- Demonstrate cache invalidation on slug change and unpublish. Replaying an event must not restore a stale page.
- Share document fixtures across Vue and React. Both examples should preserve block order and explicitly handle unknown blocks.

## Exploring

Compare requests for ARM64 images with additional deployment examples. Tell us your architecture and the obstacle you hit. Scope and dates are open. Discuss ideas in Ideas, link accepted work to an issue and close the loop with a release link.
