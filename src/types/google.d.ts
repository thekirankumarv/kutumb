declare namespace google.accounts.oauth2 {
  interface TokenResponse {
    access_token: string;
    expires_in: number;
    error?: string;
    error_description?: string;
  }
  interface TokenClient {
    requestAccessToken(options?: { prompt?: string; login_hint?: string }): void;
  }
  function initTokenClient(config: {
    client_id: string;
    scope: string;
    callback: (response: TokenResponse) => void;
    error_callback?: (error: { type: string; message?: string }) => void;
  }): TokenClient;
  function revoke(token: string, done?: () => void): void;
}

declare namespace google.picker {
  const ViewId: { DOCS: string };
  const Action: { PICKED: string; CANCEL: string };
  const Feature: { MULTISELECT_ENABLED: string };
  class DocsView {
    constructor(viewId?: string);
    setMimeTypes(types: string): DocsView;
    setOwnedByMe(owned: boolean): DocsView;
    setFileIds(ids: string): DocsView;
    setMode(mode: string): DocsView;
  }
  interface Picker {
    setVisible(visible: boolean): void;
    dispose(): void;
  }
  class PickerBuilder {
    addView(view: DocsView): PickerBuilder;
    setOAuthToken(token: string): PickerBuilder;
    setDeveloperKey(key: string): PickerBuilder;
    setAppId(id: string): PickerBuilder;
    setTitle(title: string): PickerBuilder;
    enableFeature(feature: string): PickerBuilder;
    setCallback(cb: (data: { action: string; docs?: { id: string }[] }) => void): PickerBuilder;
    build(): Picker;
  }
}

declare const gapi: { load(name: string, callback: () => void): void };
