/**
 * @jest-environment jsdom
 */
import React, { useEffect } from "react";
import { act, render } from "@testing-library/react";
import { ReactFlowProvider, useStoreApi } from "@xyflow/react";
import { useRemeasureNode } from "@features/story-editor/hooks/use-remeasure-node";

const nextFrame = () => act(() => new Promise((resolve) => requestAnimationFrame(resolve)));

const Remeasured: React.FC<{ id: string; size: number }> = ({ id, size }) => {
  const remeasure = useRemeasureNode();
  useEffect(() => remeasure(id), [remeasure, id, size]);
  return <div className="react-flow__node" data-id={id} />;
};

const newCanvas = () => {
  const updateNodeInternals = jest.fn();
  const Stub: React.FC<React.PropsWithChildren> = ({ children }) => {
    const flow = useStoreApi();
    return <div ref={(domNode) => domNode && flow.setState({ domNode, updateNodeInternals })}>{children}</div>;
  };
  const Canvas: React.FC<{ sizes: Record<string, number> }> = ({ sizes }) => (
    <ReactFlowProvider>
      <Stub>
        {Object.entries(sizes).map(([id, size]) => (
          <Remeasured key={id} id={id} size={size} />
        ))}
      </Stub>
    </ReactFlowProvider>
  );
  const requests = () => updateNodeInternals.mock.calls.map(([updates]) => [...updates.keys()]);
  return { Canvas, requests };
};

describe("useRemeasureNode", () => {
  it("measures the nodes on a canvas in one request", async () => {
    const { Canvas, requests } = newCanvas();
    render(<Canvas sizes={{ a: 1, b: 1, c: 1 }} />);
    await nextFrame();
    expect(requests()).toEqual([["a", "b", "c"]]);
  });

  it("measures only the nodes that change later", async () => {
    const { Canvas, requests } = newCanvas();
    const { rerender } = render(<Canvas sizes={{ a: 1, b: 1, c: 1 }} />);
    await nextFrame();
    rerender(<Canvas sizes={{ a: 1, b: 2, c: 2 }} />);
    await nextFrame();
    expect(requests()).toEqual([["a", "b", "c"], ["b", "c"]]);
  });

  it("keeps each canvas's requests apart", async () => {
    const first = newCanvas();
    const second = newCanvas();
    render(
      <>
        <first.Canvas sizes={{ a: 1, b: 1 }} />
        <second.Canvas sizes={{ a: 1, c: 1 }} />
      </>,
    );
    await nextFrame();
    expect(first.requests()).toEqual([["a", "b"]]);
    expect(second.requests()).toEqual([["a", "c"]]);
  });
});
