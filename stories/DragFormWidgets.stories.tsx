import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Meta, StoryFn } from "@storybook/react";
import {
  Context,
  getCellRowColumn,
  getFlowdata,
  mergeBorder,
} from "@fortune-sheet/core";
import { Workbook, useWorkbook } from "@fortune-sheet/react";
import empty from "./data/empty";

type WidgetType = "input" | "select";

type WidgetDefinition = {
  type: WidgetType;
  value: string;
  options?: string[];
};

const defaultSelectOptions = ["选项一", "选项二", "选项三"];

const getCellRect = (
  ctx: Context,
  rowIndex: number,
  colIndex: number
) => {
  if (
    rowIndex >= ctx.visibledatarow.length ||
    colIndex >= ctx.visibledatacolumn.length
  )
    return null;

  let top = rowIndex === 0 ? 0 : ctx.visibledatarow[rowIndex - 1];
  let left = colIndex === 0 ? 0 : ctx.visibledatacolumn[colIndex - 1];
  let bottom = ctx.visibledatarow[rowIndex];
  let right = ctx.visibledatacolumn[colIndex];

  const flowdata = getFlowdata(ctx);
  const merge = flowdata && mergeBorder(ctx, flowdata, rowIndex, colIndex);

  if (merge) {
    [top, bottom] = merge.row;
    [left, right] = merge.column;
  }

  return {
    top,
    left,
    width: right - left - 1,
    height: bottom - top - 1,
  };
};

const stopPropagation = (e: React.SyntheticEvent) => {
  e.stopPropagation();
};

const FormWidgetOverlay: React.FC<{
  widgets: Record<string, WidgetDefinition>;
  onChange: (key: string, value: string) => void;
}> = ({ widgets, onChange }) => {
  const { context, refs } = useWorkbook();

  if (!refs.cellArea.current) return null;

  const flowContainer = (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
      }}
    >
      {Object.entries(widgets).map(([key, widget]) => {
        const [rowIndex, colIndex] = key.split("-").map(Number);
        const rect = getCellRect(context, rowIndex, colIndex);
        if (!rect) return null;

        return (
          <div
            key={key}
            style={{
              position: "absolute",
              left: rect.left,
              top: rect.top,
              width: rect.width,
              height: rect.height,
              padding: "4px",
              boxSizing: "border-box",
              pointerEvents: "auto",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
            onMouseDown={stopPropagation}
            onMouseUp={stopPropagation}
            onClick={stopPropagation}
            onDoubleClick={stopPropagation}
          >
            {widget.type === "input" ? (
              <input
                aria-label={`输入框-${rowIndex}-${colIndex}`}
                value={widget.value}
                onChange={(e) => onChange(key, e.target.value)}
                style={{
                  width: "100%",
                  height: "100%",
                  border: "1px solid #cbd5e1",
                  borderRadius: 4,
                  padding: "0 8px",
                }}
              />
            ) : (
              <select
                aria-label={`下拉框-${rowIndex}-${colIndex}`}
                value={widget.value}
                onChange={(e) => onChange(key, e.target.value)}
                style={{
                  width: "100%",
                  height: "100%",
                  border: "1px solid #cbd5e1",
                  borderRadius: 4,
                  padding: "0 8px",
                  background: "#fff",
                }}
              >
                {(widget.options || defaultSelectOptions).map((option) => (
                  <option value={option} key={option}>
                    {option}
                  </option>
                ))}
              </select>
            )}
          </div>
        );
      })}
    </div>
  );

  return createPortal(flowContainer, refs.cellArea.current);
};

const FormWidgetDropTarget: React.FC<{
  setWidgets: React.Dispatch<
    React.SetStateAction<Record<string, WidgetDefinition>>
  >;
}> = ({ setWidgets }) => {
  const { context, refs } = useWorkbook();
  const contextRef = useRef(context);
  contextRef.current = context;

  useEffect(() => {
    const cellArea = refs.cellArea.current;
    if (!cellArea || !refs.workbookContainer.current) return undefined;

    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
    };

    const handleDrop = (e: DragEvent) => {
      e.preventDefault();
      const type = e.dataTransfer?.getData("application/x-form-widget");
      if (!type) return;

      const rc = getCellRowColumn(
        contextRef.current,
        e as unknown as MouseEvent,
        refs.workbookContainer.current!,
        refs.scrollbarX.current!,
        refs.scrollbarY.current!
      );

      if (!rc) return;
      const key = `${rc.r}-${rc.c}`;

      setWidgets((prev) => {
        if (prev[key]) return prev;

        return {
          ...prev,
          [key]:
            type === "select"
              ? { type: "select", value: defaultSelectOptions[0] }
              : { type: "input", value: "" },
        };
      });
    };

    cellArea.addEventListener("dragover", handleDragOver);
    cellArea.addEventListener("drop", handleDrop);

    return () => {
      cellArea.removeEventListener("dragover", handleDragOver);
      cellArea.removeEventListener("drop", handleDrop);
    };
  }, [refs.cellArea, refs.scrollbarX, refs.scrollbarY, refs.workbookContainer, setWidgets]);

  return null;
};

const WidgetPalette: React.FC = () => {
  const commonStyle: React.CSSProperties = {
    border: "1px dashed #94a3b8",
    borderRadius: 8,
    padding: "12px 16px",
    marginBottom: 12,
    cursor: "grab",
    background: "#f8fafc",
  };

  return (
    <div
      style={{
        width: 220,
        padding: 16,
        borderRight: "1px solid #e2e8f0",
        boxSizing: "border-box",
        background: "#ffffff",
      }}
    >
      <h3 style={{ marginTop: 0 }}>拖拽组件</h3>
      <div
        draggable
        onDragStart={(e) =>
          e.dataTransfer?.setData("application/x-form-widget", "input")
        }
        style={commonStyle}
      >
        输入框
      </div>
      <div
        draggable
        onDragStart={(e) =>
          e.dataTransfer?.setData("application/x-form-widget", "select")
        }
        style={commonStyle}
      >
        下拉框
      </div>
      <p style={{ color: "#475569", marginTop: 24, lineHeight: 1.6 }}>
        拖拽任意组件到单元格中即可创建表单控件，表单值直接在单元格内交互。
      </p>
    </div>
  );
};

const FormWidgetPlayground: React.FC = () => {
  const [widgets, setWidgets] = useState<Record<string, WidgetDefinition>>({});

  const handleChange = (key: string, value: string) => {
    setWidgets((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        value,
      },
    }));
  };

  return (
    <div
      style={{
        display: "flex",
        height: "100vh",
        boxSizing: "border-box",
        background: "#f1f5f9",
      }}
    >
      <WidgetPalette />
      <div style={{ flex: 1, minWidth: 0 }}>
        <Workbook data={[empty]}>
          <FormWidgetDropTarget setWidgets={setWidgets} />
          <FormWidgetOverlay widgets={widgets} onChange={handleChange} />
        </Workbook>
      </div>
    </div>
  );
};

export default {
  component: Workbook,
  title: "Features/拖拽表单控件",
} as Meta<typeof Workbook>;

export const DragFormControls: StoryFn<typeof Workbook> = () => (
  <FormWidgetPlayground />
);

