import ReactMarkdown from "react-markdown";
import styles from "./Markdown.module.css";

// Raw HTML is never rendered (skipHtml) and react-markdown drops javascript:/data: URLs,
// so admin-written descriptions cannot inject scripts.
const components = {
  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer nofollow" />,
  img: ({ node: _node, alt, ...props }) => <img {...props} alt={alt || ""} loading="lazy" referrerPolicy="no-referrer" />,
};

export default function Markdown({ children }) {
  return (
    <div className={styles.markdown}>
      <ReactMarkdown skipHtml components={components}>
        {children || ""}
      </ReactMarkdown>
    </div>
  );
}
