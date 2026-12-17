import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { messageApi } from "@/lib/messageApi";
import { MessageAttachmentPreview } from "./MessageAttachmentPreview";

describe("message attachment preview", () => {
  it("shows image attachments inline and opens the full image", () => {
    render(
      <MessageAttachmentPreview
        fromMe
        attachment={{
          name: "photo.png",
          mimeType: "image/png",
          url: "https://files.example.com/photo.png",
        }}
      />
    );

    expect(screen.getByAltText("photo.png")).toHaveAttribute(
      "src",
      "https://files.example.com/photo.png"
    );
    expect(screen.getByRole("link", { name: "Open photo.png" })).toHaveAttribute(
      "target",
      "_blank"
    );
  });

  it("opens PDF attachments directly at their Cloudinary inline URL", () => {
    render(
      <MessageAttachmentPreview
        fromMe={false}
        attachment={{
          name: "report.pdf",
          mimeType: "application/pdf",
          url: "https://res.cloudinary.com/demo/image/upload/v1/report.pdf",
        }}
      />
    );

    const pdfLink = screen.getByRole("link", { name: "Open report.pdf" });
    expect(pdfLink).toHaveAttribute(
      "href",
      "https://res.cloudinary.com/demo/image/upload/fl_inline/v1/report.pdf"
    );
    expect(pdfLink).toHaveAttribute("target", "_blank");
    expect(pdfLink).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByText("View PDF")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Download report.pdf" })).toHaveAttribute(
      "download",
      "report.pdf"
    );
  });

  it("recognizes PDF files when the MIME type is missing or generic", () => {
    render(
      <MessageAttachmentPreview
        fromMe={false}
        attachment={{
          name: "scanned-document.pdf",
          mimeType: "application/octet-stream",
          url: "https://res.cloudinary.com/demo/raw/upload/v1/scanned-document.pdf",
        }}
      />
    );

    expect(screen.getByText("View PDF")).toBeInTheDocument();
  });

  it("detects and opens PDFs with generic attachment metadata", async () => {
    const pdfWindow = {
      location: { href: "" },
      opener: window,
      closed: false,
      close: vi.fn(),
    } as unknown as Window;
    const openSpy = vi.spyOn(window, "open").mockReturnValue(pdfWindow);
    const pdfBlob = new Blob(["%PDF-test"], { type: "application/pdf" });
    const previewSpy = vi
      .spyOn(messageApi, "getMessageAttachmentPreview")
      .mockResolvedValue({ kind: "pdf", blob: pdfBlob });
    const createObjectURL = vi.fn(() => "blob:http://localhost/report.pdf");
    const originalCreateObjectURL = URL.createObjectURL;
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL,
    });
    const intervalSpy = vi.spyOn(window, "setInterval").mockReturnValue(1 as unknown as NodeJS.Timeout);

    try {
      render(
        <MessageAttachmentPreview
          fromMe
          messageId="507f1f77bcf86cd799439033"
          attachment={{
            name: "vax4agf4ifxyf3kttoyf",
            mimeType: "application/octet-stream",
            url: "https://res.cloudinary.com/demo/raw/upload/v1/vax4agf4ifxyf3kttoyf",
          }}
        />
      );

      await act(async () => {
        fireEvent.click(
          screen.getByRole("link", {
            name: "Download vax4agf4ifxyf3kttoyf to open with an app",
          })
        );
        await Promise.resolve();
      });

      expect(previewSpy).toHaveBeenCalledWith("507f1f77bcf86cd799439033");
      expect(createObjectURL).toHaveBeenCalledWith(pdfBlob);
      expect(pdfWindow.location.href).toBe("blob:http://localhost/report.pdf");
      expect(pdfWindow.opener).toBeNull();
      expect(intervalSpy).toHaveBeenCalled();
    } finally {
      openSpy.mockRestore();
      previewSpy.mockRestore();
      intervalSpy.mockRestore();
      if (originalCreateObjectURL) {
        Object.defineProperty(URL, "createObjectURL", {
          configurable: true,
          value: originalCreateObjectURL,
        });
      } else {
        delete (URL as typeof URL & { createObjectURL?: typeof URL.createObjectURL }).createObjectURL;
      }
    }
  });

  it("downloads Office attachments with an extension for opening locally", async () => {
    const file = new Blob(["presentation"]);
    const attachmentWindow = {
      location: { href: "" },
      opener: window,
      closed: false,
      close: vi.fn(),
    } as unknown as Window;
    const openSpy = vi.spyOn(window, "open").mockReturnValue(attachmentWindow);
    const downloadSpy = vi
      .spyOn(messageApi, "downloadMessageAttachment")
      .mockResolvedValue(file);
    const previewSpy = vi
      .spyOn(messageApi, "getMessageAttachmentPreview")
      .mockResolvedValue({ kind: "other" });
    const createObjectURL = vi.fn(() => "blob:http://localhost/presentation");
    const originalCreateObjectURL = URL.createObjectURL;
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL,
    });
    let downloadedName = "";
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        downloadedName = this.download;
      });
    const timeoutSpy = vi.spyOn(window, "setTimeout").mockReturnValue(1 as unknown as NodeJS.Timeout);

    try {
      render(
        <MessageAttachmentPreview
          fromMe={false}
          messageId="507f1f77bcf86cd799439033"
          attachment={{
            name: "presentation",
            mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            url: "https://res.cloudinary.com/demo/raw/upload/v1/presentation",
          }}
        />
      );

      await act(async () => {
        fireEvent.click(
          screen.getByRole("link", {
            name: "Download presentation.pptx to open with an app",
          })
        );
        await Promise.resolve();
      });

      expect(downloadSpy).toHaveBeenCalledWith("507f1f77bcf86cd799439033");
      expect(previewSpy).toHaveBeenCalledWith("507f1f77bcf86cd799439033");
      expect(attachmentWindow.close).toHaveBeenCalled();
      expect(downloadedName).toBe("presentation.pptx");
      expect(clickSpy).toHaveBeenCalled();
    } finally {
      openSpy.mockRestore();
      downloadSpy.mockRestore();
      previewSpy.mockRestore();
      clickSpy.mockRestore();
      timeoutSpy.mockRestore();
      if (originalCreateObjectURL) {
        Object.defineProperty(URL, "createObjectURL", {
          configurable: true,
          value: originalCreateObjectURL,
        });
      } else {
        delete (URL as typeof URL & { createObjectURL?: typeof URL.createObjectURL }).createObjectURL;
      }
    }
  });

  it("renders playable video attachments", () => {
    render(
      <MessageAttachmentPreview
        fromMe={false}
        attachment={{
          name: "clip.mp4",
          mimeType: "video/mp4",
          url: "https://files.example.com/clip.mp4",
        }}
      />
    );

    expect(screen.getByLabelText("clip.mp4").tagName).toBe("VIDEO");
  });
});
