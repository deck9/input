import { flushPromises, mount } from "@vue/test-utils";
import { AxiosError } from "axios";
import { describe, expect, it, vi } from "vitest";
import IntegrationEdit from "./IntegrationEdit.vue";
import {
    callCreateformWebhooks,
    callDeleteFormIntegration,
    callUpdateformWebhooks,
} from "@/api/webhooks.js";

vi.mock("@/api/webhooks.js", () => ({
    callCreateformWebhooks: vi.fn().mockResolvedValue({}),
    callUpdateformWebhooks: vi.fn().mockResolvedValue({}),
    callDeleteFormIntegration: vi.fn(),
}));

// the headlessui dialog needs it, jsdom has none
vi.stubGlobal(
    "ResizeObserver",
    class {
        observe() {}
        disconnect() {}
    },
);

describe("integration edit", () => {
    it("keeps the headers when a webhook is saved", async () => {
        const wrapper = mount(IntegrationEdit, {
            props: { form: { uuid: "form1" } as FormModel },
            attachTo: document.body,
        });

        wrapper.vm.edit({
            id: 1,
            name: "Zapier",
            webhook_url: "https://example.com/hook",
            webhook_method: "POST",
            headers: { Authorization: "Bearer secret" },
        } as FormWebhookModel);
        await flushPromises();

        document.querySelector("form")?.dispatchEvent(new Event("submit"));
        await flushPromises();

        expect(callUpdateformWebhooks).toHaveBeenCalledWith(
            { uuid: "form1" },
            expect.objectContaining({
                headers: { Authorization: "Bearer secret" },
            }),
        );

        wrapper.unmount();
    });

    it.each([
        ["a new", undefined, callCreateformWebhooks],
        ["an existing", { id: 1 } as FormWebhookModel, callUpdateformWebhooks],
    ])("saves %s webhook without a native form submit", async (_, webhook, call) => {
        vi.mocked(call).mockClear();
        const wrapper = mount(IntegrationEdit, {
            props: { form: { uuid: "form1" } as FormModel },
            attachTo: document.body,
        });

        wrapper.vm.edit(webhook);
        await flushPromises();

        const event = new Event("submit", { cancelable: true });
        document.querySelector("form")?.dispatchEvent(event);
        await flushPromises();

        expect(event.defaultPrevented).toBe(true);
        expect(call).toHaveBeenCalledOnce();

        wrapper.unmount();
    });

    it.each([
        ["Add Integration", undefined, false],
        ["Edit Integration", { id: 1 } as FormWebhookModel, true],
    ])("%s panel: delete button shown is %s", async (title, webhook, shown) => {
        const wrapper = mount(IntegrationEdit, {
            props: { form: { uuid: "form1" } as FormModel },
            attachTo: document.body,
        });

        wrapper.vm.edit(webhook);
        await flushPromises();

        expect(document.body.textContent).toContain(title);
        expect(document.body.textContent?.includes("Delete Integration")).toBe(
            shown,
        );

        wrapper.unmount();
    });

    it("keeps the panel open with the entries and shows errors when a save fails", async () => {
        vi.useFakeTimers({ toFake: ["setTimeout"] });
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.mocked(callUpdateformWebhooks)
            .mockRejectedValueOnce(
                new AxiosError("Unprocessable", "ERR_BAD_REQUEST", undefined, null, {
                    status: 422,
                    data: { errors: { webhook_url: ["The webhook url is invalid."] } },
                } as never),
            )
            .mockRejectedValueOnce(new Error("Network Error"))
            .mockResolvedValueOnce({} as never);
        const wrapper = mount(IntegrationEdit, {
            props: { form: { uuid: "form1" } as FormModel },
            attachTo: document.body,
        });

        wrapper.vm.edit({
            id: 1,
            name: "Zapier",
            webhook_url: "nope",
            webhook_method: "POST",
        } as FormWebhookModel);
        await flushPromises();

        const save = async () => {
            document.querySelector("form")?.dispatchEvent(new Event("submit"));
            await flushPromises();
            vi.advanceTimersByTime(500);
            await flushPromises();
        };

        await save();
        expect(document.body.textContent).toContain("Edit Integration");
        expect(document.querySelector('[role="alert"]')?.textContent).toContain(
            "Couldn't save the integration",
        );
        expect(document.body.textContent).toContain("The webhook url is invalid.");
        expect(
            (document.querySelector("#webhook-url") as HTMLInputElement).value,
        ).toBe("nope");
        expect(wrapper.emitted("updated")).toBeUndefined();

        await save();
        expect(document.querySelector('[role="alert"]')).not.toBeNull();
        expect(document.body.textContent).not.toContain("The webhook url is invalid.");

        await save();
        expect(document.querySelector('[role="alert"]')).toBeNull();
        expect(wrapper.emitted("updated")).toHaveLength(1);
        expect(document.body.textContent).not.toContain("Edit Integration");

        wrapper.unmount();
        vi.useRealTimers();
    });

    it("keeps the panel open with an error until a delete succeeds", async () => {
        vi.useFakeTimers({ toFake: ["setTimeout"] });
        vi.stubGlobal("confirm", () => true);
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.mocked(callDeleteFormIntegration)
            .mockRejectedValueOnce(new Error("500"))
            .mockResolvedValueOnce(true);
        const wrapper = mount(IntegrationEdit, {
            props: { form: { uuid: "form1" } as FormModel },
            attachTo: document.body,
        });

        wrapper.vm.edit({ id: 1 } as FormWebhookModel);
        await flushPromises();

        const clickDelete = async () => {
            Array.from(document.querySelectorAll("button"))
                .find((b) => b.textContent?.trim() === "Delete Integration")
                ?.click();
            await flushPromises();
            vi.advanceTimersByTime(500);
            await flushPromises();
        };

        await clickDelete();
        expect(document.body.textContent).toContain("Edit Integration");
        expect(document.querySelector('[role="alert"]')?.textContent).toContain(
            "Couldn't delete the integration. Try again.",
        );
        expect(wrapper.emitted("updated")).toBeUndefined();

        await clickDelete();
        expect(wrapper.emitted("updated")).toHaveLength(1);
        expect(document.body.textContent).not.toContain("Edit Integration");

        wrapper.unmount();
        vi.useRealTimers();
    });
});
