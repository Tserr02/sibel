import { publicAsset } from "../utils/publicAsset";
import PropTypes from "prop-types";
import home from "../data/home.json";
import "./Component3.css";
const Component3 = ({ className = "" }) => {
  return (
    <div className={`parent5 ${className}`}>
      <h2 className="h22">{home.aboutTitle}</h2>
      <div className="parent6">
        <img
          className="icon"
          loading="lazy"
          alt=""
          src={home.aboutImage}
        />
        <section className="frame-parent5">
          <div className="parent7">
            <h3 className="h34">
              <span className="span">{home.aboutHeadingAccent}</span>{" "}
              <span className="span2">{home.aboutHeadingRest}</span>
            </h3>
            <div className="div7" style={{ whiteSpace: "pre-line" }}>
              {home.aboutDescription}
            </div>
          </div>
          <div className="frame-parent6">
            <div className="frame-parent7">
              <div className="frame">
                <h3 className="h35">{home.experienceLabel}</h3>
              </div>
              <div className="vector-container">
                <img className="frame-child3" alt="" src={publicAsset("./Vector-5.svg")} />
                <h1 className="h12">{home.experienceValue}</h1>
              </div>
            </div>
            <img
              className="image-10-icon"
              loading="lazy"
              alt=""
              src={home.experienceImage}
            />
          </div>
        </section>
      </div>
    </div>
  );
};
Component3.propTypes = {
  className: PropTypes.string,
};
export default Component3;
