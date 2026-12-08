const BrandWordmark = ({ as: Tag = "span", size = "text-2xl", strongClassName = "font-semibold", className = "", ...props }) => (
    <Tag {...props} className={`rcs-wordmark whitespace-nowrap focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${size} font-normal ${className}`}>
        <span className={strongClassName}>RCS</span> travels
    </Tag>
);

export default BrandWordmark;
