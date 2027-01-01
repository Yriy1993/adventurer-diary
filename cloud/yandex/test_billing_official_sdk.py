"""Actual official SDK messages over local in-process stub; no account calls."""
import unittest
from unittest.mock import patch
from google.protobuf.json_format import ParseDict
from yandex.cloud.billing.usage_records.v1 import consumption_core_service_pb2 as pb
from yandex.cloud.billing.usage_records.v1 import consumption_core_service_pb2_grpc as rpc
from billing_readonly import GrpcTransport, METHODS, ENDPOINT
from test_billing_readonly import NOW, REQUEST, account_fixture, sku_fixture, account, sku
class OfficialSdkTests(unittest.TestCase):
    def test_exact_official_messages_roundtrip(self):
        class Stub:
            def GetBillingAccountUsageReport(self,req,metadata,timeout):
                assert req.billing_account_id==REQUEST["billing_account_id"]
                assert req.DESCRIPTOR.fields_by_name["aggregation_period"].enum_type.values_by_number[req.aggregation_period].name=="DAY"
                return ParseDict(account_fixture(),pb.BillingAccountUsageReportResponse())
            def GetSKUUsageReport(self,req,metadata,timeout):
                return ParseDict(sku_fixture(),pb.SKUUsageReportResponse())
        t=GrpcTransport(Stub(),pb.UsageReportRequest,lambda:("fixture-secret",NOW+300),lambda:NOW)
        self.assertEqual(account(t(METHODS[0],REQUEST)),account())
        self.assertEqual(sku(t(METHODS[1],REQUEST)),sku())
    def test_official_factory_uses_only_fixed_endpoint_tls_no_retry(self):
        with patch("grpc.secure_channel") as connect:
            t=GrpcTransport.official(lambda:("fixture-secret",NOW+300),lambda:NOW)
            self.assertIsInstance(t.stub,rpc.ConsumptionCoreServiceStub)
            self.assertEqual(connect.call_args.args[0],ENDPOINT)
            self.assertIn(("grpc.enable_retries",0),connect.call_args.kwargs["options"])
