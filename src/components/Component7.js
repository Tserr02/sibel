import { publicAsset } from "../utils/publicAsset";
import { sitePath } from "../utils/sitePath";
import IconoirnavArrowLeft from "./IconoirnavArrowLeft";
import FrameComponent from "./FrameComponent";
import PropTypes from "prop-types";
import { projects } from "../data/projects";
import "./Component7.css";
const Component7 = ({ className = "" }) => {
  const openProjectsPage = () => {
    window.location.href = sitePath("/projects");
  };

  return (
    <div className={`frame-parent12 ${className}`}>
      <div className="parent12">
        <h2 className="h25">Реализованные проекты</h2>
        <IconoirnavArrowLeft
          iconoirnavArrowLeftBackgroundColor="transparent"
          iconoirnavArrowLeftGap="4px"
          iconoirnavArrowLeftBorder="1px solid #737373"
          iconoirnavArrowLeftPadding="0px 24px"
          iconoirnavArrowLeftHeight="64px"
          iconoirnavArrowLeftBorderRadius="16px"
          iconoirnavArrowLeftWidth="unset"
          iconoirnavArrowLeftMargin="unset"
          iconoirnavArrowLeftPosition="unset"
          iconoirnavArrowLeftTop="unset"
          iconoirnavArrowLeftLeft="unset"
          iconoirnavArrowLeftBackdropFilter="unset"
          showTxt
          button="Смотреть еще"
          buttonColor="rgba(49, 49, 49, 0.7)"
          iconoirnavArrowRight={publicAsset("./iconoir-nav-arrow-right.svg")}
          showIconoirnavArrowRight
          iconoirnavArrowRightHeight="24px"
          iconoirnavArrowRightMaxHeight="unset"
          onClick={openProjectsPage}
        />
      </div>
      <div className="frame-parent13">
        {projects.slice(0, 3).map((project, index) => (
          <FrameComponent
            key={project.slug}
            projectSlug={project.slug}
            image19={project.image}
            image19IconBorderRadius={index === 2 ? "16px" : undefined}
            prop={project.title}
            prop1={project.customer}
            prop2={project.year}
          />
        ))}
      </div>
    </div>
  );
};
Component7.propTypes = {
  className: PropTypes.string,
};
export default Component7;
