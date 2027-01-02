import { afterEach, describe, expect, mock, test } from "bun:test";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { MESSAGES } from "../../../core/messages";
import type { Entry } from "../../files/hooks/use-attachments";
import { AttachmentsControl } from "./attachments";

afterEach(cleanup);

const png = (name: string) =>
  new File([new Uint8Array(10)], name, { type: "image/png" });

function show(
  items: Entry[],
  canCapture = true,
  onMaskText: (value: boolean) => void = () => {},
  maskText = false,
) {
  render(
    <AttachmentsControl
      messages={MESSAGES.en}
      locale="en"
      region={createRef<HTMLDivElement>()}
      items={items}
      locked={false}
      overTotal={false}
      canCapture={canCapture}
      busy={false}
      notice={null}
      maskText={maskText}
      onMaskText={onMaskText}
      onCapture={() => {}}
      onDrop={() => {}}
      onRemove={() => {}}
      onEdit={() => {}}
    />,
  );
}

describe("the names of the edit buttons", () => {
  test("a capture is named by its place among the captures, an upload by its file", () => {
    show([
      {
        id: "a",
        file: png("one.png"),
        captured: true,
        pageUrl: "https://a.test/x",
      },
      { id: "b", file: png("photo.png") },
      {
        id: "c",
        file: png("two.png"),
        captured: true,
        pageUrl: "https://a.test/y",
      },
    ]);
    expect(screen.getByRole("button", { name: "Edit capture 1" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Edit capture 2" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Edit photo.png" })).toBeTruthy();
  });

  test("a capture that carries a refusal keeps its caption but has no Edit", () => {
    show([
      {
        id: "a",
        file: png("one.png"),
        captured: true,
        pageUrl: "https://a.test/x",
        refusal: "Too big",
      },
    ]);
    expect(screen.getByText("Captured on a.test")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Edit/ })).toBeNull();
  });
});

describe("the one attachments section", () => {
  test("captures and uploads sit together in one list under Attachments", () => {
    show([
      {
        id: "a",
        file: png("one.png"),
        captured: true,
        pageUrl: "https://a.test/x",
      },
      { id: "b", file: png("photo.png") },
    ]);
    const files = screen.getByRole("group", { name: MESSAGES.en.files.label });
    expect(files.textContent).toContain("Captured on a.test");
    expect(files.textContent).toContain("photo.png");
    expect(screen.queryByTestId("capture-section")).toBeNull();
  });

  test("one Attach button opens a menu of Capture this page and Upload a file", async () => {
    show([]);
    const files = screen.getByRole("group", { name: MESSAGES.en.files.label });
    expect(within(files).getAllByRole("button")).toHaveLength(1);
    await userEvent.click(
      within(files).getByRole("button", {
        name: MESSAGES.en.screenshot.attach,
      }),
    );
    expect(
      await screen.findByRole("menuitem", { name: MESSAGES.en.screenshot.add }),
    ).toBeTruthy();
    expect(
      screen.getByRole("menuitem", { name: MESSAGES.en.screenshot.upload }),
    ).toBeTruthy();
    for (const item of screen.getAllByRole("menuitem"))
      expect(item.querySelector("svg[data-glyph]")).not.toBeNull();
    expect(screen.queryByText("Screenshot")).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
  });

  test("the mask option is a checkable row of the menu and keeps it open", async () => {
    const onMaskText = mock(() => {});
    show([], true, onMaskText);
    await userEvent.click(
      screen.getByRole("button", { name: MESSAGES.en.screenshot.attach }),
    );
    const row = await screen.findByRole("menuitemcheckbox", {
      name: new RegExp(MESSAGES.en.screenshot.maskText),
    });
    expect(row.getAttribute("aria-checked")).toBe("false");
    await userEvent.click(row);
    expect(onMaskText).toHaveBeenCalledWith(true);
    expect(screen.queryByRole("menuitemcheckbox")).toBeTruthy();
  });

  test("Enter and Space on the focused mask row toggle it and keep the menu open", async () => {
    const onMaskText = mock(() => {});
    show([], true, onMaskText);
    await userEvent.click(
      screen.getByRole("button", { name: MESSAGES.en.screenshot.attach }),
    );
    const row = await screen.findByRole("menuitemcheckbox", {
      name: new RegExp(MESSAGES.en.screenshot.maskText),
    });
    row.focus();
    expect(document.activeElement).toBe(row);
    await userEvent.keyboard("{Enter}");
    expect(onMaskText).toHaveBeenCalledTimes(1);
    expect(onMaskText).toHaveBeenLastCalledWith(true);
    expect(screen.queryByRole("menuitemcheckbox")).toBeTruthy();
    row.focus();
    await userEvent.keyboard(" ");
    expect(onMaskText).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("menuitemcheckbox")).toBeTruthy();
  });

  test("with the mask on, the row is checked and a toggle asks to turn it off", async () => {
    const onMaskText = mock(() => {});
    show([], true, onMaskText, true);
    await userEvent.click(
      screen.getByRole("button", { name: MESSAGES.en.screenshot.attach }),
    );
    const row = await screen.findByRole("menuitemcheckbox", {
      name: new RegExp(MESSAGES.en.screenshot.maskText),
    });
    expect(row.getAttribute("aria-checked")).toBe("true");
    await userEvent.click(row);
    expect(onMaskText).toHaveBeenCalledWith(false);
  });

  test("without capture support the Attach button picks a file, with no menu nor mask switch", () => {
    show([], false);
    expect(
      screen.getByRole("button", { name: MESSAGES.en.screenshot.attach }),
    ).toBeTruthy();
    expect(screen.queryByText(MESSAGES.en.screenshot.maskText)).toBeNull();
    expect(
      screen.getByRole("group", { name: MESSAGES.en.files.label }),
    ).toBeTruthy();
  });
});

describe("a refused file", () => {
  test("is brought into view after a refused drop", async () => {
    const scroll = mock(() => {});
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scroll;
    try {
      const refused = { file: png("big.png"), refusal: "Too big" };
      const view = (items: Entry[]) => (
        <AttachmentsControl
          messages={MESSAGES.en}
          locale="en"
          region={createRef<HTMLDivElement>()}
          items={items}
          locked={false}
          overTotal={false}
          canCapture={false}
          busy={false}
          notice={null}
          maskText={false}
          onMaskText={() => {}}
          onCapture={() => {}}
          onDrop={() => {}}
          onRemove={() => {}}
          onEdit={() => {}}
        />
      );
      const { rerender } = render(view([]));
      const input = document.querySelector(
        '[data-slot="file-dialog-input"]',
      ) as HTMLInputElement;
      const bad = new File([new Uint8Array(1)], "x.exe", { type: "x/y" });
      Object.defineProperty(input, "files", {
        value: [bad],
        configurable: true,
      });
      fireEvent.change(input);
      // The dialog's refusals reach the control in a microtask, before the parent's items change.
      await Promise.resolve();
      rerender(view([{ id: "r", ...refused }]));
      await waitFor(() => expect(scroll).toHaveBeenCalled());
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });
});

describe("the drop target", () => {
  test("is the form: a file dropped beside the attachments row is handled", () => {
    const onDrop = mock(() => {});
    render(
      <form>
        <input aria-label="Title" />
        <AttachmentsControl
          messages={MESSAGES.en}
          locale="en"
          region={createRef<HTMLDivElement>()}
          items={[]}
          locked={false}
          overTotal={false}
          canCapture={false}
          busy={false}
          notice={null}
          maskText={false}
          onMaskText={() => {}}
          onCapture={() => {}}
          onDrop={onDrop}
          onRemove={() => {}}
          onEdit={() => {}}
        />
      </form>,
    );
    fireEvent.drop(screen.getByLabelText("Title"), {
      dataTransfer: { files: [png("a.png")], types: ["Files"] },
    });
    expect(onDrop).toHaveBeenCalled();
  });
});

describe("the drop overlay", () => {
  test("shows over another part of the form on dragenter", async () => {
    render(
      <form>
        <input aria-label="Title" />
        <AttachmentsControl
          messages={MESSAGES.en}
          locale="en"
          region={createRef<HTMLDivElement>()}
          items={[]}
          locked={false}
          overTotal={false}
          canCapture={false}
          busy={false}
          notice={null}
          maskText={false}
          onMaskText={() => {}}
          onCapture={() => {}}
          onDrop={() => {}}
          onRemove={() => {}}
          onEdit={() => {}}
        />
      </form>,
    );
    fireEvent.dragEnter(screen.getByLabelText("Title"), {
      dataTransfer: { files: [png("a.png")], types: ["Files"] },
    });
    await waitFor(() =>
      expect(
        screen.getAllByText(MESSAGES.en.files.dropTitle).length,
      ).toBeGreaterThan(0),
    );
  });
});
