"""Renderer-agnostic flowchart contract for React Flow (D44).

Never carries pixel coordinates, raw SVG, HTML, or executable code.
Uses `source` and `target` on edges to align directly with `@xyflow/react`
and avoid Pydantic field-alias pitfalls with `exclude_unset`.
"""

from typing import Annotated, Literal

from pydantic import Field, field_validator, model_validator

from app.schemas.board import Identifier, StrictModel

FlowchartDirection = Literal["TB", "LR"]
FlowchartNodeKind = Literal["start_end", "step", "decision", "note"]
FlowchartElementState = Literal["default", "focus", "valid", "error", "added", "muted"]


def _plain_nonblank(value: str, field_name: str) -> str:
    if not value.strip() or "<" in value or ">" in value:
        raise ValueError(f"{field_name} must be plain nonblank text without markup")
    return value


class FlowchartNode(StrictModel):
    id: Identifier
    label: Annotated[str, Field(min_length=1, max_length=80)]
    kind: FlowchartNodeKind = "step"
    state: FlowchartElementState = "default"

    @field_validator("label")
    @classmethod
    def check_label(cls, value: str) -> str:
        return _plain_nonblank(value, "Node label")


class FlowchartEdge(StrictModel):
    id: Identifier
    source: Identifier
    target: Identifier
    label: Annotated[str, Field(min_length=1, max_length=40)] | None = None
    animated: bool = False
    state: FlowchartElementState = "default"

    @field_validator("label")
    @classmethod
    def check_label(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _plain_nonblank(value, "Edge label")


class FlowchartSpec(StrictModel):
    protocolVersion: Literal["1.0"] = "1.0"
    direction: FlowchartDirection = "TB"
    nodes: Annotated[list[FlowchartNode], Field(min_length=1, max_length=30)]
    edges: Annotated[list[FlowchartEdge], Field(max_length=40)] = []
    caption: Annotated[str, Field(min_length=1, max_length=200)] | None = None

    @field_validator("caption")
    @classmethod
    def check_caption(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _plain_nonblank(value, "Caption")

    @model_validator(mode="after")
    def validate_graph(self) -> "FlowchartSpec":
        node_ids = [node.id for node in self.nodes]
        if len(node_ids) != len(set(node_ids)):
            raise ValueError("Flowchart node IDs must be unique")
        edge_ids = [edge.id for edge in self.edges]
        if len(edge_ids) != len(set(edge_ids)):
            raise ValueError("Flowchart edge IDs must be unique")
        known = set(node_ids)
        for edge in self.edges:
            if edge.source not in known or edge.target not in known:
                raise ValueError(f"Edge {edge.id} references an unknown node")
        return self
