// Settings-page row card: left-hand content plus an optional `trailing` control.
const SettingRow = ({ as: Tag = "li", children, trailing, onClick, className = "", tone = "bg-surface-muted", ...props }) => {
    const Content = Tag === "label" ? "span" : "div";
    return (
        <Tag
            {...props}
            onClick={onClick}
            className={`account-panel-motion setting-row-surface font-normal text-3xl w-full select-none flex justify-between items-center gap-5 ${tone} text-ink ${onClick ? "cursor-pointer transition-transform duration-150 ease-out active:scale-[0.99]" : ""} ${className}`}
        >
            <Content className={`min-w-0 flex-1 break-words ${trailing != null ? "pr-2" : ""}`}>{children}</Content>
            {trailing != null && <Content className="shrink-0">{trailing}</Content>}
        </Tag>
    );
};

export default SettingRow;
