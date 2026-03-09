import { createBrowserRouter, createHashRouter } from "react-router-dom";
import App from "./App";
import RequestBuilder from "./pages/RequestBuilder";
import TestResults from "./pages/TestResults";
import { isDesktop } from "./lib/desktop";

const routes = [
  {
    path: "/",
    element: <App />,
    children: [
      { index: true, element: <RequestBuilder /> },
      { path: "builder", element: <RequestBuilder /> },
      { path: "tests/:jobId", element: <TestResults /> },
    ],
  },
];

export const router = isDesktop() ? createHashRouter(routes) : createBrowserRouter(routes);
