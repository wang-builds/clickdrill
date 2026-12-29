# ClickDrill

**Turn screenshots into hands-on software practice.** Mark a target on each screenshot and give learners one offline HTML file. No accounts, browser extensions or training server.

[**Try it**](https://wang-builds.github.io/clickdrill/#en) · [**Take the challenge**](https://wang-builds.github.io/clickdrill/#en-test) · [**Review a group**](https://wang-builds.github.io/clickdrill/#en-review) · [中文](README.md)

[**Download the 1.0 kit**](https://wang-builds.github.io/clickdrill/ClickDrill-1.0.zip) · [**Open a lesson on mobile**](https://wang-builds.github.io/clickdrill/#en-join) · [Training and hiring](https://wang-builds.github.io/clickdrill/#en-contact)

**Onboarding a support team?** [Take four fictional calls](https://wang-builds.github.io/clickdrill/support-en.html) · [Run a team session](https://wang-builds.github.io/clickdrill/support-en.html#coach)

[![ClickDrill with a fictional coffee shop order](docs/media/demo-en.png)](https://wang-builds.github.io/clickdrill/#en)

## Refund issued. Are both parcels stopped?

[Watch the 52-second walkthrough](https://wang-builds.github.io/portfolio/notes/refund/#watch) or [try the next ticket](https://wang-builds.github.io/clickdrill/support-en.html#retry-2). The recording shows what happens when you promise both parcels have been stopped. Look at the IDs before you revise the reply. The tickets are fictional. The clip uses synthetic English narration with English and Chinese captions.

[![A support call with dispatch records and a choice of three replies](docs/media/support-en.png)](https://wang-builds.github.io/clickdrill/support-en.html)

[Try the calls](https://wang-builds.github.io/clickdrill/support-en.html) before reading any hints. Four fictional cases cover split shipments, conflicting scans, missing records and a new update. Each reply has its own explanation. [Check the first ticket in the simulated help desk](https://wang-builds.github.io/portfolio/work/#support/T-83) (Chinese).

[Run a session](https://wang-builds.github.io/clickdrill/support-en.html#coach) with the [English trainer kit](https://wang-builds.github.io/clickdrill/support-kit-en.zip). Unzip it and read `START.txt`. It includes a follow-up question, the practice page, the editor and a matching screenshot project. You can change prompts, hints and targets. Text inside screenshots stays fixed. Reply-specific feedback is custom to this case. Paste voluntary return codes to share a practice link containing only ticket numbers. The original attempts stay intact.

[Discuss a paid pilot with Yang](https://wang-builds.github.io/clickdrill/support-en.html#workWith) using a fictional example. We can agree on scope, timing and price before starting.

## Practice a milk swap

A customer wants oat milk in a latte. Find the right drink, choose the milk, then check that the order increases from ¥72 to ¥75 before saving. Try tapping the wrong drink first. You'll see the miss when you finish. The café is fictional.

**Learn** shows the target. **Challenge** hides it. A first try counts only if the first click is correct without a hint. Review where you clicked, then retry only the steps you missed or needed help with. Retries leave the first challenge report intact.

## Practice a real tool

I used ClickDrill to teach a task in [CutWord](https://github.com/wang-builds/cutword). In the [five-step practice](https://wang-builds.github.io/clickdrill/cutword-en.html), keep a ferry departure time when a retake overlaps a translated caption. Then open the real editor from the practice page and export the corrected subtitles. The screens come from my own application with fictional sample data.

## When a chat app only previews the attachment

Save the HTML file first. Open [Join](https://wang-builds.github.io/clickdrill/#en-join) in a browser and choose the saved file. The link itself contains no course. The tool reads lesson data without running attachment scripts. Offline, use Join in ClickDrill.html from the kit.

After Challenge, choose **Copy return code** to share one line of text instead of a file. If the browser blocks copying, select the text manually. A code and a file from the same round count once.

## Teach a group without a backend

1. Choose **Create a drill**. Paste, drop or select one screenshot per step. Write each task and drag a rectangle over its correct control. Add optional hints, reorder steps or duplicate a screen.
2. Paint over private fields with **Redact**, preview the drill and check every image and label. Save both the learner HTML and the matching editable project JSON.
3. Share the HTML with your learners. They can open it in a browser offline, practice and download a personal text report. After Challenge they can optionally give you a separate JSON return.
4. Open the corresponding project and choose **Returns**. Import files or paste one code per line. Add more batches in the same dialog. Save the summary before closing it. Pick the steps to revisit and download a shorter refresher with its own matching project.

[Try group review](https://wang-builds.github.io/clickdrill/#en-review) with six simulated attempts. Only two first tries succeed on the second step. Make a refresher for just that task. Imported returns replace the simulation.

## What leaves the browser?

Nothing is sent automatically. The hosted page loads from GitHub Pages. You can save the tool at the bottom of the page and use it offline. Use a browser that runs JavaScript, as attachment viewers may disable it. Save before reloading.

- The practice HTML includes the screenshots with redactions applied, task text, hints, targets and player. The project JSON preserves editable steps, including partial drafts. Redactions are baked into exported pixels in both formats. Check every copy, including duplicate screenshots, and review all wording. There is no automatic privacy detection.
- A personal text report contains task text, title and performance. No screenshots or click coordinates. The optional return contains only a lesson version, a random attempt ID, miss counts and hint flags. It has no name, device ID, images, task text or click coordinates.
- Repeated copies of the same return count once. A new challenge counts as another attempt. Editing creates a new version. Keep matching project files. The player includes the answers and returns are editable. Use this for practice, never as proof of identity or competence.
- One target per step, up to 24 steps. Static PNG, JPEG and WebP up to 12 MiB and 24 megapixels each. Images are scaled to a maximum side of 2200 pixels. The combined encoded image limit is 32 MiB. Up to 200 accepted attempts per review. The first 20 misses per step are marked visually, all misses count.

[Build and test](DEVELOPMENT.md) · [Report a problem using synthetic data](https://github.com/wang-builds/clickdrill/issues/new/choose) · [Ask Yang He about a training pilot](mailto:a3152557994@gmail.com?subject=ClickDrill)
