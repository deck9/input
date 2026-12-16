import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";
import { createI18n, useI18n } from "vue-i18n";

import localeDE from "@i18n/de.json";
import localeEN from "@i18n/en.json";
import localeFR from "@i18n/fr.json";
import localeNO from "@i18n/no.json";
import localePL from "@i18n/pl.json";
import localeSK from "@i18n/sk.json";
import localeUK from "@i18n/uk.json";
import localeZH from "@i18n/zh.json";

const messages = {
    en: localeEN,
    de: localeDE,
    sk: localeSK,
    fr: localeFR,
    no: localeNO,
    pl: localePL,
    uk: localeUK,
    zh: localeZH,
};

type Tree = { [key: string]: string | Tree };

function keys(tree: Tree, prefix = ""): string[] {
    return Object.entries(tree).flatMap(([key, value]) =>
        typeof value === "string"
            ? [prefix + key]
            : keys(value, `${prefix}${key}.`),
    );
}

function i18nFor(locale: string) {
    return createI18n({
        legacy: false,
        locale,
        fallbackLocale: "en",
        missingWarn: false,
        fallbackWarn: false,
        messages,
    });
}

describe("translations", () => {
    it.each(Object.keys(messages))("renders every message in %s", (locale) => {
        const { t } = i18nFor(locale).global;

        for (const key of keys(messages.en)) {
            const text = t(key, { fileName: "a.pdf", maxFileSize: 5, maxFiles: 3, n: 2 });
            expect(text, key).not.toBe("");
            expect(text, key).not.toMatch(/\{(fileName|maxFileSize|maxFiles|n)\}/);
        }
    });

    it.each(Object.keys(messages))("fills parameters in %s", (locale) => {
        const { t } = i18nFor(locale).global;

        const text = t("validation.file_size", { fileName: "report.pdf", maxFileSize: 5 });

        expect(text).toContain("report.pdf");
        expect(text).toContain("5");
    });

    it("escapes HTML in a parameter when the message renders", () => {
        const fileName = '<img src=x onerror="alert(1)">.pdf';
        // Block.vue passes the translated validator message through t() again.
        const Message = defineComponent({
            setup() {
                const { t } = useI18n();
                const message = t("validation.file_size", { fileName, maxFileSize: 5 });
                return () => h("p", t(message));
            },
        });

        const wrapper = mount(Message, { global: { plugins: [i18nFor("en")] } });

        expect(wrapper.find("img").exists()).toBe(false);
        expect(wrapper.html()).toContain("&lt;img src=x onerror=\"alert(1)\"&gt;.pdf");
        expect(wrapper.text()).toContain(fileName);
    });

    it("keeps message syntax in a parameter as plain text", () => {
        const fileName = "{n} @:required | x.pdf";
        const { t } = i18nFor("en").global;

        expect(t(t("validation.file_size", { fileName, maxFileSize: 5 }))).toContain(fileName);
    });
});
