import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { ErrorScreen } from "./error-screen";
import { OfflineGuard } from "./offline";
import { OfflineStrip } from "./offline-strip";
import { SendButton } from "./send-button";
import { TabBar } from "./tab-bar";

const push = vi.fn();
let pathname = "/";
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useRouter: () => ({ push }),
}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));

function connection(online: boolean) {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
  fireEvent(window, new Event(online ? "online" : "offline"));
}

beforeEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
  pathname = "/";
  // jsdom has no dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
});

test("the button of a form is locked and says so while sending", () => {
  const { rerender } = render(<SendButton sending={false}>ส่ง</SendButton>);
  expect(screen.getByRole("button", { name: "ส่ง" })).toBeEnabled();
  rerender(<SendButton sending>ส่ง</SendButton>);
  expect(screen.getByRole("button", { name: "กำลังส่ง…" })).toBeDisabled();
});

test.each([
  ["/buddy", "หน้าแรก"],
  ["/buddy/letters", "ข้อความ"],
  ["/buddy/letters/1", "ข้อความ"],
])("at %s the menu marks %s", (address, label) => {
  pathname = address;
  const picture = { src: "/star.png", width: 48, height: 48 };
  render(
    <TabBar
      label="Buddy–Budder"
      tabs={[
        { href: "/buddy", label: "หน้าแรก", picture },
        { href: "/buddy/letters", label: "ข้อความ", picture },
      ]}
    />,
  );
  expect(
    screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page")
      .map((link) => link.textContent),
  ).toEqual([label]);
});

test("the error page gives the code but never the error itself", () => {
  const error = Object.assign(new Error("สิ่งที่คนพิมพ์"), { digest: "123" });
  const retry = vi.fn();
  render(<ErrorScreen error={error} retry={retry} />);
  expect(screen.getByText("123")).toBeInTheDocument();
  expect(document.body).not.toHaveTextContent("สิ่งที่คนพิมพ์");
  expect(screen.queryByRole("link", { name: /1323/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "ลองใหม่" }));
  expect(retry).toHaveBeenCalledOnce();
});

test("the error page of Mental Health keeps the hotline", () => {
  pathname = "/care/support";
  render(<ErrorScreen error="?" retry={vi.fn()} />);
  expect(screen.getByRole("link", { name: /1323/ })).toHaveAttribute(
    "href",
    "tel:1323",
  );
});

test("a strip says how old the page is while offline", () => {
  render(<OfflineStrip />);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  connection(false);
  expect(screen.getByRole("status")).toHaveTextContent(
    /ออฟไลน์อยู่ นี่คือข้อมูลเมื่อ \d\d\.\d\d น\./,
  );
  connection(true);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

test("offline, a link waits for the connection and the form keeps its text", () => {
  render(
    <>
      <textarea defaultValue="พิมพ์ค้างไว้" />
      <a href="/care">Mental Health</a>
      <OfflineGuard />
    </>,
  );
  connection(false);
  fireEvent.click(screen.getByText("Mental Health"));
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(push).not.toHaveBeenCalled();
  expect(screen.getByRole("textbox")).toHaveValue("พิมพ์ค้างไว้");

  connection(true);
  expect(push).toHaveBeenCalledWith("/care");
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("offline, someone can go back to the page they were on", () => {
  render(
    <>
      <a href="/care">Mental Health</a>
      <OfflineGuard />
    </>,
  );
  connection(false);
  fireEvent.click(screen.getByText("Mental Health"));
  fireEvent.click(screen.getByRole("button", { name: "กลับไปหน้าเดิม" }));
  connection(true);
  expect(push).not.toHaveBeenCalled();
});
