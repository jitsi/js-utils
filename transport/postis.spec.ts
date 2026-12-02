/**
 * Unit tests for the postis postMessage channel.
 */
import { expect } from '@esm-bundle/chai';

import Postis from './postis';

const SCOPE = 'postis_spec_scope';
const METHOD = 'message';

/**
 * Creates a same-origin iframe and resolves once it has loaded.
 *
 * @returns {Promise<HTMLIFrameElement>}
 */
function createFrame(): Promise<HTMLIFrameElement> {
    return new Promise(resolve => {
        const frame = document.createElement('iframe');

        frame.addEventListener('load', () => resolve(frame), { once: true });
        frame.srcdoc = '<!DOCTYPE html><html><body></body></html>';
        document.body.appendChild(frame);
    });
}

/**
 * Posts a postis message to the test window from the given window, so that the event's source is that window.
 *
 * @param {Window} from - The window to send the message from.
 * @param {string} params - The message params.
 * @returns {void}
 */
function postFrom(from: Window, params: string): void {
    const data = JSON.stringify({
        method: METHOD,
        params,
        postis: true,
        scope: SCOPE
    });

    // Run the call inside the sending window, so that it is the source of the message event.
    (from as any).eval(`parent.postMessage(${JSON.stringify(data)}, '*')`);
}

/**
 * Resolves after the message events posted so far have been dispatched.
 *
 * @returns {Promise<void>}
 */
function flush(): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, 100));
}

describe('postis', () => {
    let target: HTMLIFrameElement;
    let other: HTMLIFrameElement;
    let postis: Postis;
    let received: string[];

    beforeEach(async () => {
        target = await createFrame();
        other = await createFrame();
        received = [];
        postis = new Postis({
            scope: SCOPE,
            window: target.contentWindow as Window
        });
        postis.listen(METHOD, (params: string) => received.push(params));
    });

    afterEach(() => {
        postis.destroy();
        target.remove();
        other.remove();
    });

    it('should deliver a message sent by the target window', async () => {
        postFrom(target.contentWindow as Window, 'from-target');
        await flush();

        expect(received).to.deep.equal([ 'from-target' ]);
    });

    it('should ignore a message sent by another frame', async () => {
        postFrom(other.contentWindow as Window, 'from-other');
        await flush();

        expect(received).to.deep.equal([]);
    });

    it('should ignore a message sent by the listening window itself', async () => {
        window.postMessage(JSON.stringify({
            method: METHOD,
            params: 'from-self',
            postis: true,
            scope: SCOPE
        }), '*');
        await flush();

        expect(received).to.deep.equal([]);
    });

    it('should ignore a message in another scope', async () => {
        (target.contentWindow as any).eval(`parent.postMessage(${JSON.stringify(JSON.stringify({
            method: METHOD,
            params: 'other-scope',
            postis: true,
            scope: 'another_scope'
        }))}, '*')`);
        await flush();

        expect(received).to.deep.equal([]);
    });
});
