declare module "@/components/diary/solid/face-unlock.jsx" {
  export function mountFaceUnlock(
    container: HTMLElement,
    props: {
      disabled: boolean;
      onBusyChange: (busy: boolean) => void;
      onSuccess: () => void;
    },
  ): {
    setDisabled: (disabled: boolean) => void;
    dispose: () => void;
  };
}
