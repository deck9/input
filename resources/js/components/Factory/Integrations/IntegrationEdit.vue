<template>
  <TransitionRoot as="template" :show="open">
    <Dialog as="div" class="relative z-10" @close="close">
      <div class="fixed inset-0 bg-grey-900/25" />

      <div class="fixed inset-0 overflow-hidden">
        <div class="absolute inset-0 overflow-hidden">
          <div
            class="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10"
          >
            <TransitionChild
              as="template"
              enter="transform transition ease-out duration-200 sm:duration-400"
              enter-from="translate-x-full"
              enter-to="translate-x-0"
              leave="transform transition ease-in duration-200 sm:duration-300"
              leave-from="translate-x-0"
              leave-to="translate-x-full"
            >
              <DialogPanel class="pointer-events-auto w-screen max-w-lg">
                <form
                  @submit.prevent="saveIntegration"
                  class="flex h-full flex-col divide-y divide-grey-200 bg-white shadow-xl"
                >
                  <div
                    class="flex min-h-0 flex-1 flex-col overflow-y-scroll py-6"
                  >
                    <div class="px-4 sm:px-6">
                      <div class="flex items-start justify-between">
                        <DialogTitle
                          class="text-base font-semibold leading-6 text-grey-900"
                        >
                          {{
                            webhook?.id ? "Edit Integration" : "Add Integration"
                          }}</DialogTitle
                        >
                        <div class="ml-3 flex h-7 items-center">
                          <button
                            type="button"
                            class="rounded-md bg-white px-2 text-grey-400 hover:text-grey-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            @click="close"
                          >
                            <span class="sr-only">Close panel</span>
                            <D9Icon name="close" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                    <div class="relative mt-6 flex-1 px-4 sm:px-6">
                      <div class="mb-4">
                        <D9Label id="webhook-name" label="Name" />
                        <D9Input
                          id="webhook-name"
                          type="text"
                          block
                          v-model="name"
                          placeholder="Name"
                        />
                        <p
                          v-if="fieldErrors.name"
                          class="mt-1 text-sm text-red-700"
                        >
                          {{ fieldErrors.name[0] }}
                        </p>
                      </div>
                      <div class="mb-4">
                        <D9Label id="webhook-method" label="Submit Method" />
                        <D9Select
                          id="webhook-method"
                          block
                          :options="webhookRequestMethod"
                          v-model="webhookMethod"
                        />
                        <p
                          v-if="fieldErrors.webhook_method"
                          class="mt-1 text-sm text-red-700"
                        >
                          {{ fieldErrors.webhook_method[0] }}
                        </p>
                      </div>
                      <div class="mb-4">
                        <D9Label id="webhook-url" label="Webhook URL" />
                        <D9Input
                          id="webhook-url"
                          icon="external-link"
                          type="url"
                          block
                          v-model="webhookUrl"
                          placeholder="https://"
                        />
                        <p
                          v-if="fieldErrors.webhook_url"
                          class="mt-1 text-sm text-red-700"
                        >
                          {{ fieldErrors.webhook_url[0] }}
                        </p>
                      </div>
                      <div v-if="webhook?.id" class="mb-4">
                        <button
                          type="button"
                          class="text-sm text-red-500 underline"
                          :disabled="isSaving"
                          @click="deleteIntegration"
                        >
                          Delete Integration
                        </button>
                        <p
                          v-if="hasDeleteFailed"
                          role="alert"
                          class="mt-2 text-sm text-red-700"
                        >
                          Couldn't delete the integration. Try again.
                        </p>
                      </div>
                    </div>
                  </div>
                  <div
                    class="flex flex-shrink-0 justify-end px-4 py-4"
                    :class="{ 'pointer-events-none opacity-50': isSaving }"
                  >
                    <p
                      v-if="hasSaveFailed"
                      role="alert"
                      class="mr-auto self-center text-sm text-red-700"
                    >
                      Couldn't save the integration. Check your entries and try
                      again.
                    </p>
                    <D9Button
                      label="Cancel"
                      type="button"
                      @click="close"
                      color="light"
                    />
                    <D9Button
                      label="Save"
                      type="submit"
                      class="ml-4"
                      :is-loading="isSaving"
                    />
                  </div>
                </form>
              </DialogPanel>
            </TransitionChild>
          </div>
        </div>
      </div>
    </Dialog>
  </TransitionRoot>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { isAxiosError } from "axios";
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  TransitionChild,
  TransitionRoot,
} from "@headlessui/vue";
import { D9Label, D9Input, D9Select, D9Button, D9Icon } from "@deck9/ui";
import {
  callCreateformWebhooks,
  callUpdateformWebhooks,
  callDeleteFormIntegration,
} from "@/api/webhooks.js";

const emits = defineEmits<{
  (e: "updated"): void;
}>();

const props = defineProps<{
  form: FormModel;
}>();

const webhook = ref<FormWebhookModel | null>(null);
const open = ref(false);
const isSaving = ref(false);
const hasDeleteFailed = ref(false);
const hasSaveFailed = ref(false);
const fieldErrors = ref<Record<string, string[]>>({});

const webhookRequestMethod = ref([
  { id: "GET", label: "GET", value: "GET" },
  { id: "POST", label: "POST", value: "POST" },
]);

const name = ref("");
const webhookMethod = ref(webhookRequestMethod.value[0]);
const webhookUrl = ref("");

const edit = (payload?: FormWebhookModel) => {
  if (payload) {
    webhook.value = payload;

    name.value = payload.name;
    webhookUrl.value = payload.webhook_url;
    webhookMethod.value =
      webhookRequestMethod.value.find(
        (item) => item.value === payload.webhook_method
      ) ?? webhookRequestMethod.value[0];
  } else {
    webhook.value = null;
    name.value = "";
    webhookUrl.value = "";
    webhookMethod.value = webhookRequestMethod.value[0];
  }

  hasDeleteFailed.value = false;
  hasSaveFailed.value = false;
  fieldErrors.value = {};
  open.value = true;
};

const close = () => {
  open.value = false;
  webhook.value = null;
};

const deleteIntegration = async () => {
  if (!webhook.value) return;

  if (!confirm("Are you sure you want to delete this webhook?")) return;

  isSaving.value = true;
  hasDeleteFailed.value = false;

  try {
    await callDeleteFormIntegration(props.form, webhook.value);

    emits("updated");

    setTimeout(() => {
      close();
      isSaving.value = false;
    }, 500);
  } catch (e) {
    console.error(e);
    hasDeleteFailed.value = true;
    isSaving.value = false;
  }
};

const saveIntegration = async () => {
  isSaving.value = true;
  hasSaveFailed.value = false;
  fieldErrors.value = {};

  try {
    if (webhook.value && webhook.value.id) {
      await callUpdateformWebhooks(props.form, {
        ...webhook.value,
        name: name.value,
        webhook_method: webhookMethod.value?.value,
        webhook_url: webhookUrl.value,
      });
    } else {
      await callCreateformWebhooks(props.form, {
        name: name.value,
        webhook_method: webhookMethod.value?.value,
        webhook_url: webhookUrl.value,
        headers: {},
      });
    }

    emits("updated");

    setTimeout(() => {
      close();
      isSaving.value = false;
    }, 500);
  } catch (e) {
    console.error(e);
    hasSaveFailed.value = true;
    if (isAxiosError(e) && e.response?.status === 422) {
      fieldErrors.value = e.response.data?.errors ?? {};
    }
    isSaving.value = false;
  }
};

defineExpose({ edit });
</script>
