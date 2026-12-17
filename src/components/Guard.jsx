import { Component } from 'react';

/** Keeps an unexpected error in one tool from blanking the whole site. */
export default class Guard extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { console.error(error); }
  render() {
    if (!this.state.error) return this.props.children;
    return <section className="route" hidden={!this.props.active}><div className="tool">
      <h1>Something went wrong</h1>
      <p className="lede">This page hit an unexpected error: {String(this.state.error.message || this.state.error)}</p>
      <div className="seg"><button onClick={() => { location.hash = '#' + this.props.route; location.reload(); }}>Reload this tool</button></div>
    </div></section>;
  }
}
