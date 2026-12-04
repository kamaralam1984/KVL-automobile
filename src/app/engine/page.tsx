"use client";
import { PageHeading } from "@/components/ui/page-heading";
import { EngineSimulator } from "@/components/dashboard/engine-simulator";
export default function EnginePage(){return <><PageHeading eyebrow="Powertrain lab / 04" title="Engine Simulator" description="Explore throttle response, RPM, torque and estimated power through a simplified interactive engine model."/><EngineSimulator/></>}
