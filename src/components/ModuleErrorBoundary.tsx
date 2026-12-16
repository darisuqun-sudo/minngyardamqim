import { Component, type ReactNode } from 'react';

type Props = { children: ReactNode; uyghur: boolean };

export class ModuleErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const { uyghur } = this.props;
    return (
      <section role="alert" className="rounded-xl border border-slate-300 p-4 dark:border-slate-700">
        <p>{uyghur ? 'بۇ بۆلەك ئېچىلمىدى. باشقا بۆلەكنى تاللىسىڭىز ياكى بەتنى يېڭىلىسىڭىز بولىدۇ.' : 'This section could not open. Choose another section or reload the page.'}</p>
        <button className="mt-3 rounded bg-indigo-700 px-4 py-2 text-white" onClick={() => window.location.reload()}>
          {uyghur ? 'بەتنى يېڭىلاش' : 'Reload page'}
        </button>
      </section>
    );
  }
}
