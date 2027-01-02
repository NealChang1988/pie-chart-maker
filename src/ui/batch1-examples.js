/** Default examples for the eight Batch 1 English tools. */

export const BATCH1_TOOLS = ["pareto", "tchart", "raci", "comparison", "gauge", "runchart", "orgchart", "sipoc"];

export function isBatch1(tool) {
  return BATCH1_TOOLS.includes(tool);
}

export function batch1Defaults(tool) {
  const shared = { palette: "soft", font: "sans", background: "white", legend: true };
  if (tool === "pareto") {
    return {
      ...shared,
      merge: false,
      groupOther: false,
      topN: 3,
      show80: true,
      rotateLabels: false,
    };
  }
  if (tool === "tchart") {
    return { ...shared, lineStyle: "t", align: "left" };
  }
  if (tool === "raci") {
    return { ...shared, legend: true, blockOnA: true, hideEmpty: false };
  }
  if (tool === "comparison") {
    return { ...shared, yesNoMode: "text", highlightDiff: false };
  }
  if (tool === "gauge") {
    return {
      ...shared,
      style: "180",
      decimals: 0,
      bandsOn: true,
      bands: [
        { from: 0, to: 50, label: "Low", color: "#A3471A" },
        { from: 50, to: 80, label: "Mid", color: "#E09F3E" },
        { from: 80, to: 100, label: "High", color: "#2F6F4E" },
      ],
    };
  }
  if (tool === "runchart") {
    return { ...shared, center: "median", splitAt: "", showNotes: true, showValues: false, unit: "minutes" };
  }
  if (tool === "orgchart") {
    return { ...shared, orientation: "tb", exportCollapsed: false, zoom: 1 };
  }
  return {
    ...shared,
    numberProcess: true,
    showArrows: true,
    showDefinitions: true,
    landscape: true,
  };
}

export function batch1Example(tool) {
  const settings = batch1Defaults(tool);
  if (tool === "pareto") {
    return {
      title: "Delivery problems",
      headers: ["Category", "Value"],
      rows: [
        ["Late delivery", "50"],
        ["Damaged box", "30"],
        ["Wrong item", "15"],
        ["Other issues", "5"],
      ],
      settings,
    };
  }
  if (tool === "tchart") {
    return {
      title: "Working from home",
      leftHeader: "Advantages",
      rightHeader: "Disadvantages",
      left: ["No commute", "Flexible breaks", "Quiet workspace"],
      right: ["Fewer casual conversations", "Distractions at home"],
      settings,
    };
  }
  if (tool === "raci") {
    return {
      title: "Community event",
      tasks: ["Book venue", "Plan program", "Collect fees", "Send reminders"],
      roles: ["Coordinator", "Events Lead", "Treasurer", "Volunteers"],
      grid: [
        ["A", "R", "C", "I"],
        ["C", "A", "I", "R"],
        ["I", "C", "A", "R"],
        ["A", "R", "I", "C"],
      ],
      settings,
    };
  }
  if (tool === "comparison") {
    return {
      title: "Ways to commute",
      features: ["Duration", "Weather dependent", "Parking needed", "Cost per trip"],
      items: ["Bus", "Bike", "Train"],
      grid: [
        ["40 min", "25 min", "30 min"],
        ["No", "Yes", "No"],
        ["No", "Yes", "No"],
        ["$2", "$0", "$3"],
      ],
      highlights: [],
      settings,
    };
  }
  if (tool === "gauge") {
    return {
      title: "Packed boxes",
      value: "72",
      min: "0",
      max: "100",
      unit: "boxes",
      target: "",
      settings,
    };
  }
  if (tool === "runchart") {
    return {
      title: "Order packing time",
      headers: ["Period", "Value", "Note"],
      rows: [
        ["Week 1", "12", ""],
        ["Week 2", "10", ""],
        ["Week 3", "11", ""],
        ["Week 4", "13", ""],
        ["Week 5", "9", "New checklist"],
        ["Week 6", "8", ""],
        ["Week 7", "9", ""],
        ["Week 8", "7", ""],
      ],
      settings,
    };
  }
  if (tool === "orgchart") {
    return {
      title: "Small team",
      headers: ["ID", "Name or role", "Reports to", "Department"],
      rows: [
        ["1", "Director", "", "Office"],
        ["2", "Operations Lead", "1", "Operations"],
        ["3", "Sales Lead", "1", "Sales"],
        ["4", "Scheduler", "2", "Operations"],
        ["5", "Analyst", "2", "Operations"],
        ["6", "Account Rep", "3", "Sales"],
      ],
      collapsed: [],
      settings,
    };
  }
  return {
    title: "Order fulfillment",
    start: "Customer places an order",
    end: "Parcel is on the way",
    columns: {
      Suppliers: ["Customer", "Warehouse"],
      Inputs: ["Order details", "Packed goods"],
      Process: ["Receive order", "Pack items", "Ship order"],
      Outputs: ["Shipped parcel", "Shipping notice"],
      Customers: ["Customer"],
    },
    settings,
  };
}

export function emptyBatch1(tool) {
  const example = batch1Example(tool);
  const settings = example.settings;
  if (tool === "pareto") return { title: "", headers: ["Category", "Value"], rows: [["", ""], ["", ""], ["", ""], ["", ""]], settings };
  if (tool === "tchart") return { title: "", leftHeader: "Advantages", rightHeader: "Disadvantages", left: [""], right: [""], settings };
  if (tool === "raci") {
    return {
      title: "",
      tasks: ["", "", "", ""],
      roles: ["Role 1", "Role 2", "Role 3", "Role 4"],
      grid: Array.from({ length: 4 }, () => ["", "", "", ""]),
      settings,
    };
  }
  if (tool === "comparison") {
    return {
      title: "",
      features: ["", "", "", ""],
      items: ["Item 1", "Item 2", "Item 3"],
      grid: Array.from({ length: 4 }, () => ["", "", ""]),
      highlights: [],
      settings,
    };
  }
  if (tool === "gauge") return { title: "", value: "", min: "0", max: "100", unit: "", target: "", settings };
  if (tool === "runchart") {
    return {
      title: "",
      headers: ["Period", "Value", "Note"],
      rows: Array.from({ length: 8 }, () => ["", "", ""]),
      settings,
    };
  }
  if (tool === "orgchart") {
    return {
      title: "",
      headers: ["ID", "Name or role", "Reports to", "Department"],
      rows: Array.from({ length: 6 }, () => ["", "", "", ""]),
      collapsed: [],
      settings,
    };
  }
  return {
    title: "",
    start: "",
    end: "",
    columns: { Suppliers: [""], Inputs: [""], Process: [""], Outputs: [""], Customers: [""] },
    settings,
  };
}
